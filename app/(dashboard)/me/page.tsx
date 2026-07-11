"use client";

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

import Image from "next/image";
import Link from "next/link";
import DatePicker, { DateObject } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import { type ChangeEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type SyntheticEvent, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ProductSubmitForm from "@/components/creator/ProductSubmitForm";
import NeedSubmitForm from "@/components/needs/NeedSubmitForm";
import IdeaSubmitForm from "@/components/creator/IdeaSubmitForm";
import CampaignSubmitForm from "@/components/creator/CampaignSubmitForm";
import { SquareImageCropper } from "@/components/forms/SquareImageCropper";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { emojiFor } from "@/lib/emoji-icon";
import { avatarById, readyAvatars, type ReadyAvatar } from "@/lib/avatars";
import { UserAvatar } from "@/components/UserAvatar";
import { CONTENT_CATEGORIES, NEED_TAG_LIMIT, NEED_TAG_SUGGESTIONS, NEED_URGENCY_OPTIONS, normalizeNeedTags, normalizeNeedUrgency } from "@/lib/content-taxonomy";
import {
  ArrowLeft,
  AtSign,
  Award,
  ExternalLink,
  FileText,
  Bell,
  Bookmark,
  Box,
  Compass,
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
  ChevronLeft,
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
  Mail,
  Phone,
  Globe2,
  Pencil,
  UploadCloud,
  LockKeyhole,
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
import { DashboardToastHost, showDashboardToast } from "@/components/dashboard/DashboardToast";

type Tone = "violet" | "emerald" | "sky" | "orange" | "rose" | "slate";

type DashboardView =
  | "for-me"
  | "products"
  | "needs"
  | "campaigns"
  | "supports"
  | "campaign-tracking"
  | "messages"
  | "support"
  | "invite"
  | "saved"
  | "following"
  | "reminders"
  | "rewards"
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
  "support",
  "invite",
  "saved",
  "following",
  "reminders",
  "rewards",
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
  { view: "invite", keys: ["referral", "invite", "دعوت", "معرفی"] },
  { view: "payments", keys: ["payment", "wallet", "credit", "refund", "settlement", "invoice", "پرداخت", "کیف پول", "اعتبار", "تسویه"] },
  { view: "badges", keys: ["badge", "reward", "achievement", "level", "نشان", "پاداش", "امتیاز"] },
  { view: "reminders", keys: ["reminder", "calendar", "یادآور", "یادآوری"] },
  { view: "campaign-tracking", keys: ["campaign", "hamrahi", "همراهی", "کمپین"] },
  { view: "products", keys: ["product", "محصول"] },
  { view: "needs", keys: ["need", "نیاز", "ایده"] },
];

function notificationViewKey(item: NotificationBadgeSource): DashboardView | undefined {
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

type NavItem = {
  id: DashboardView;
  title: string;
  icon: LucideIcon;
  badge?: string;
};

type SidebarGroupId = "manage" | "tracking" | "finance";

type SidebarNavGroup = {
  id: SidebarGroupId;
  title: string;
  icon: LucideIcon;
  badge?: string;
  items: NavItem[];
};

type TaskItem = {
  title: string;
  description: string;
  action: string;
  icon: LucideIcon;
  tone: Tone;
  priority: "فوری" | "مهم" | "معمولی";
};

type SummaryCard = {
  title: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  tone: Tone;
  href: string;
};

type TimelineItem = {
  title: string;
  description: string;
  time: string;
  tag: string;
  icon: LucideIcon;
  tone: Tone;
};

type SmallCard = {
  title: string;
  subtitle: string;
  meta: string;
  icon: LucideIcon;
  tone: Tone;
};

const MASCOT_IMAGE_SRC = "/images/me/cheerful-purple-mascot.webp";

const toneClasses: Record<Tone, {
  soft: string;
  text: string;
  border: string;
  icon: string;
  glow: string;
  dot: string;
}> = {
  violet: {
    soft: "bg-violet-50",
    text: "text-violet-700",
    border: "border-violet-100",
    icon: "bg-violet-600 text-white",
    glow: "shadow-violet-100",
    dot: "bg-violet-600",
  },
  emerald: {
    soft: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-100",
    icon: "bg-emerald-500 text-white",
    glow: "shadow-emerald-100",
    dot: "bg-emerald-500",
  },
  sky: {
    soft: "bg-sky-50",
    text: "text-sky-700",
    border: "border-sky-100",
    icon: "bg-sky-500 text-white",
    glow: "shadow-sky-100",
    dot: "bg-sky-500",
  },
  orange: {
    soft: "bg-orange-50",
    text: "text-orange-700",
    border: "border-orange-100",
    icon: "bg-orange-500 text-white",
    glow: "shadow-orange-100",
    dot: "bg-orange-500",
  },
  rose: {
    soft: "bg-rose-50",
    text: "text-rose-700",
    border: "border-rose-100",
    icon: "bg-rose-500 text-white",
    glow: "shadow-rose-100",
    dot: "bg-rose-500",
  },
  slate: {
    soft: "bg-slate-50",
    text: "text-slate-700",
    border: "border-slate-100",
    icon: "bg-slate-700 text-white",
    glow: "shadow-slate-100",
    dot: "bg-slate-400",
  },
};

const sidebarHomeItem: NavItem = { id: "for-me", title: "برای من", icon: Home };
const sidebarGrowthItem: NavItem = { id: "badges", title: "رشد و اعتبار", icon: Award };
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
      { id: "campaign-tracking", title: "همراهی‌های من", icon: Rocket },
      { id: "messages", title: "گفت‌وگوهای من", icon: MessageCircle },
      { id: "saved", title: "ذخیره‌شده‌ها", icon: Bookmark },
      { id: "following", title: "دنبال‌شده‌ها", icon: Bell },
      { id: "reminders", title: "یادآوری‌های لانچ", icon: CalendarCheck },
    ],
  },
  {
    id: "finance",
    title: "مالی و پاداش",
    icon: WalletCards,
    items: [
      { id: "rewards", title: "پاداش‌ها", icon: Gift },
      { id: "payments", title: "پرداخت‌ها", icon: CreditCard },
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

// ناوبری داخلیِ داشبورد از هر کامپوننتی، بدون prop-drilling: URL را عوض می‌کند و
// همان listenerِ popstate که در صفحه ثبت شده، تبِ فعال را همگام می‌کند. (کلیکِ
// <Link> به همان مسیرِ /me به‌تنهایی تبِ فعال را عوض نمی‌کرد چون فقط روی mount/popstate سینک می‌شود.)
function goToDashboardView(view: DashboardView, extraQuery?: string) {
  if (typeof window === "undefined") return;
  const base = view === "for-me" ? "/me" : `/me?view=${view}`;
  const url = extraQuery ? `${base}${view === "for-me" ? "?" : "&"}${extraQuery}` : base;
  // به ScrollManager بگو این popstateِ مصنوعی forward است (back نیست) تا موقعیت را بازنگرداند.
  (window as unknown as { __ravajSkipScrollPop?: boolean }).__ravajSkipScrollPop = true;
  window.history.pushState(null, "", url);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo(0, 0); // viewِ جدیدِ داشبورد → بالای صفحه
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

function navigateFromDashboard(href: string) {
  if (typeof window === "undefined") return;

  const view = dashboardViewFromHref(href);
  if (view) {
    const url = new URL(href, window.location.origin);
    url.searchParams.delete("view");
    const extraQuery = url.searchParams.toString();
    goToDashboardView(view, extraQuery || undefined);
    return;
  }

  window.location.assign(href);
}

function handleDashboardLinkClick(href: string, event: ReactMouseEvent<HTMLAnchorElement>) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

  event.preventDefault();
  navigateFromDashboard(href);
}

const quickActions: { title: string; description: string; icon: LucideIcon; tone: Tone; view: DashboardView }[] = [
  { title: "ثبت محصول", description: "محصول جدید ثبت کن", icon: Box, tone: "emerald", view: "product-submit" },
  { title: "ثبت نیاز", description: "نیاز جدید ثبت کن", icon: ClipboardList, tone: "violet", view: "need-submit" },
  { title: "ثبت ایده", description: "ایده جدید بساز", icon: Lightbulb, tone: "orange", view: "idea-submit" },
  { title: "ساخت همراهی", description: "همراهی جدید بساز", icon: Heart, tone: "violet", view: "hamrahi-submit" },
];

// نمایشِ هر مقصدِ قابل‌انتخاب برای «دسترسی سریع» (برچسب/آیکون/رنگ). کلیدها = ShortcutView.
const SHORTCUT_META: Record<ShortcutView, { label: string; description: string; icon: LucideIcon; tone: Tone }> = {
  "product-submit": { label: "ثبت محصول", description: "محصول جدید ثبت کن", icon: Box, tone: "emerald" },
  "need-submit": { label: "ثبت نیاز", description: "نیاز جدید ثبت کن", icon: ClipboardList, tone: "violet" },
  "idea-submit": { label: "ثبت ایده", description: "ایده جدید بساز", icon: Lightbulb, tone: "orange" },
  "hamrahi-submit": { label: "ساخت همراهی", description: "همراهی جدید بساز", icon: Heart, tone: "violet" },
  products: { label: "محصولات من", description: "مدیریت محصول‌ها", icon: Box, tone: "violet" },
  needs: { label: "نیازهای من", description: "نیازهای ثبت‌شده", icon: ClipboardList, tone: "violet" },
  campaigns: { label: "همراهی‌ها", description: "دعوت‌های همراهی تو", icon: Rocket, tone: "violet" },
  supports: { label: "حمایت‌های من", description: "حمایت‌ها و پاداش", icon: Heart, tone: "rose" },
  messages: { label: "گفت‌وگوهای من", description: "پیام‌ها و پاسخ‌ها", icon: MessageCircle, tone: "violet" },
  saved: { label: "ذخیره‌شده‌ها", description: "موارد ذخیره‌شده", icon: Bookmark, tone: "sky" },
  following: { label: "دنبال‌شده‌ها", description: "موارد دنبال‌شده", icon: Bell, tone: "orange" },
  reminders: { label: "یادآوری‌های لانچ", description: "یادآوری‌ها", icon: CalendarCheck, tone: "violet" },
  rewards: { label: "پاداش‌ها", description: "پاداش‌های تو", icon: Gift, tone: "emerald" },
  payments: { label: "پرداخت‌ها", description: "تراکنش‌ها", icon: CreditCard, tone: "emerald" },
  badges: { label: "رشد و اعتبار", description: "نشان‌ها و اعتبار", icon: Award, tone: "orange" },
  account: { label: "حساب من", description: "تنظیمات حساب", icon: User, tone: "sky" },
  invite: { label: "دعوت دوستان", description: "کد دعوت و پاداش", icon: UserPlus, tone: "violet" },
  support: { label: "پشتیبانی", description: "تیکت پشتیبانی", icon: LifeBuoy, tone: "rose" },
};

const taskItems: TaskItem[] = [
  {
    title: "کمپین ابزار مدیریت سفارش نیاز به آپدیت دارد",
    description: "۳ روز از آخرین گزارش گذشته است. یک آپدیت کوتاه منتشر کن.",
    action: "ثبت آپدیت",
    icon: TrendingUp,
    tone: "orange",
    priority: "فوری",
  },
  {
    title: "پاداش حمایت شما آماده دریافت است",
    description: "۳ ماه استفاده رایگان در انتظار شماست.",
    action: "دریافت پاداش",
    icon: Gift,
    tone: "emerald",
    priority: "مهم",
  },
  {
    title: "نیاز شما ۵ پاسخ جدید گرفته",
    description: "درخواست طراحی داشبورد مدیریتی چند پاسخ تازه دارد.",
    action: "مشاهده پاسخ‌ها",
    icon: MessageCircle,
    tone: "sky",
    priority: "معمولی",
  },
  {
    title: "اطلاعات محصول شما نیاز به تکمیل دارد",
    description: "برای نمایش بهتر، لینک مشاهده محصول و راه ارتباط را کامل کنید.",
    action: "تکمیل اطلاعات",
    icon: ClipboardList,
    tone: "violet",
    priority: "مهم",
  },
];

const summaryCards: SummaryCard[] = [
  { title: "محصولات من", value: "۲", detail: "۱ در انتظار تأیید", icon: Box, tone: "violet", href: "/me?view=products" },
  { title: "نیازهای من", value: "۳", detail: "۱ نیاز داغ شده", icon: ClipboardList, tone: "violet", href: "/me?view=needs" },
  { title: "ایده‌ها و همراهی‌های من", value: "۲", detail: "۱ کمپین فعال", icon: Lightbulb, tone: "orange", href: "/me?view=campaigns" },
  { title: "حمایت‌های من", value: "۴", detail: "۱ پاداش آماده", icon: Heart, tone: "rose", href: "/me?view=supports" },
];

const timelineItems: TimelineItem[] = [
  {
    title: "سازنده به پیام شما پاسخ داد",
    description: "درباره طراحی داشبورد مدیریتی پاسخ تازه ثبت شد.",
    time: "۲ ساعت پیش",
    tag: "گفت‌وگو",
    icon: MessageCircle,
    tone: "violet",
  },
  {
    title: "آپدیت جدید برای محصول دنبال‌شده منتشر شد",
    description: "ابزار مدیریت سفارش نسخه آزمایشی خود را منتشر کرد.",
    time: "۵ ساعت پیش",
    tag: "آپدیت",
    icon: Bell,
    tone: "sky",
  },
  {
    title: "کمپین اپلیکیشن فروشگاهی به ۷۴٪ هدف رسید",
    description: "۱۲ نفر امروز همراه شدند و مسیر ساخت فعال‌تر شد.",
    time: "دیروز",
    tag: "همراهی",
    icon: TrendingUp,
    tone: "emerald",
  },
  {
    title: "پاداش ۳ ماه استفاده رایگان فعال شد",
    description: "کد پاداش داخل بخش پاداش‌های من آماده استفاده است.",
    time: "۲ روز پیش",
    tag: "پاداش",
    icon: Gift,
    tone: "orange",
  },
];

const supportCards: SmallCard[] = [
  { title: "ابزار مدیریت سفارش", subtitle: "در حال ساخت", meta: "پاداش: ۳ ماه استفاده رایگان", icon: ShieldCheck, tone: "violet" },
  { title: "اپلیکیشن فروشگاهی", subtitle: "۷۴٪ تکمیل شده", meta: "کد تخفیف ۳۰٪ آماده است", icon: Gift, tone: "rose" },
];

const followedCards: SmallCard[] = [
  { title: "سیستم مدیریت تاکنون", subtitle: "محصول", meta: "آپدیت جدید دارد", icon: Box, tone: "violet" },
  { title: "نیاز به ابزار رابط کاربری", subtitle: "نیاز", meta: "۳ پاسخ تازه", icon: ClipboardList, tone: "emerald" },
  { title: "کمپین سلامت روان", subtitle: "همراهی", meta: "۱۲ روز باقی‌مانده", icon: Heart, tone: "rose" },
];

const suggestedCards: SmallCard[] = [
  { title: "ربات حسابداری سبز", subtitle: "براساس علاقه‌های شما", meta: "محصول", icon: Box, tone: "emerald" },
  { title: "پلتفرم آموزش آنلاین بیان", subtitle: "در حال توسعه", meta: "ایده", icon: Lightbulb, tone: "sky" },
  { title: "نیاز به داشبورد فروش", subtitle: "فرصت ساخت", meta: "نیاز داغ", icon: Target, tone: "orange" },
];

const recentPayments = [
  { title: "حمایت از ابزار مدیریت سفارش", amount: "۵۰۰,۰۰۰ تومان", time: "دیروز" },
  { title: "حمایت از اپلیکیشن فروشگاهی", amount: "۳۰۰,۰۰۰ تومان", time: "۳ روز پیش" },
  { title: "حمایت از کلاس آنلاین بیان", amount: "۲۰۰,۰۰۰ تومان", time: "۶ روز پیش" },
];

const messages = [
  { name: "سارا محمدی", subject: "درباره زمان تحویل محصول پرسیده...", status: "پاسخ بده", tone: "violet" as Tone },
  { name: "مهدی کاظمی", subject: "آیا امکان نسخه موبایل وجود دارد؟", status: "در انتظار پاسخ", tone: "emerald" as Tone },
  { name: "تیم اپلیکیشن فروشگاهی", subject: "همه ایده‌ها آپدیت جدید منتشر می‌شود.", status: "مشاهده", tone: "rose" as Tone },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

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

export default function RavajDashboardTabletHeadersFixedPage() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [activeView, setActiveView] = useState<DashboardView>("for-me");
  const [sourceNeedSlug, setSourceNeedSlug] = useState("");
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  // همگام‌سازی تب فعال با پارامتر ?view= در URL تا لینک‌های /me?view=... کار کنند
  // (ورود مستقیم، دکمه‌های میان‌بر، بازگشت مرورگر و …).
  useEffect(() => {
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const view = params.get("view");
      setActiveView(isDashboardView(view) ? view : "for-me");
      setSourceNeedSlug(params.get("need")?.trim() ?? "");
    };
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  // بَجِ اعلانِ منوهای سایدبار (مثلاً پاسخ‌های خوانده‌نشده روی «گفت‌وگوهای من»).
  // با هر تغییرِ تب دوباره می‌خوانیم تا بعد از خواندنِ اعلان‌ها به‌روز شود.
  const [navBadges, setNavBadges] = useState<Record<string, number>>({});
  useEffect(() => {
    let active = true;
    const loadBadges = () => {
      fetch("/api/me/nav-badges", { credentials: "include", cache: "no-store" })
        .then((r) => r.json())
        .then((d) => { if (active) setNavBadges(d.badges ?? {}); })
        .catch(() => {});
    };
    const handleNotificationSync = (event: Event) => {
      const detail = (event as CustomEvent<{ notifications?: NotificationBadgeSource[] }>).detail;
      if (active && Array.isArray(detail?.notifications)) {
        setNavBadges(notificationBadgeCounts(detail.notifications));
      }
      loadBadges();
    };
    loadBadges();
    window.addEventListener("ravaj:notifications-changed", loadBadges);
    window.addEventListener("ravaj:notifications-sync", handleNotificationSync as EventListener);
    return () => {
      active = false;
      window.removeEventListener("ravaj:notifications-changed", loadBadges);
      window.removeEventListener("ravaj:notifications-sync", handleNotificationSync as EventListener);
    };
  }, [activeView]);

  // فقط اسکلتِ بارگذاری (پیش از رسیدنِ متریک واقعی) — هیچ عددِ فیکی نشان داده نمی‌شود.
  const todayStats = useMemo(
    () => [
      { label: "گفت‌وگوهای من", value: "…", icon: MessageCircle, tone: "violet" as Tone },
      { label: "اعلان نخوانده", value: "…", icon: Bell, tone: "sky" as Tone },
      { label: "پرداخت موفق", value: "…", icon: WalletCards, tone: "emerald" as Tone },
      { label: "تعامل‌های من", value: "…", icon: Heart, tone: "orange" as Tone },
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
    <main dir="rtl" className="min-h-screen overflow-x-hidden bg-[#fbf9ff] text-slate-950 [&_button:not(:disabled)]:cursor-pointer [font-family:var(--font-vazirmatn),var(--font-iransans),Tahoma,sans-serif]">
      <DashboardSidebar activeView={activeView} badges={navBadges} onViewChange={handleViewChange} onLogoutClick={() => setLogoutModalOpen(true)} />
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

      <div className="lg:pr-[304px] xl:pr-[320px]">
        <DashboardTopbar
          activeView={activeView}
          onOpenNav={() => setMobileNavOpen(true)}
          onViewChange={handleViewChange}
          onLogoutClick={() => setLogoutModalOpen(true)}
        />

        <div className="mx-auto w-full max-w-[1560px] min-w-0 space-y-4 px-3 pb-8 pt-4 sm:space-y-5 sm:px-5 sm:pt-5 md:px-6 xl:px-8">
          <DashboardTabContent activeView={activeView} todayStats={todayStats} sourceNeedSlug={sourceNeedSlug} />
        </div>
      </div>

      <DashboardToastHost />

      <LogoutConfirmModal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        onConfirm={async () => {
          try {
            await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
          } finally {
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

        .dashboard-card {
          border: 1px solid rgba(237, 233, 254, 0.95);
          background: rgba(255, 255, 255, 0.88);
          border-radius: 1.65rem;
          box-shadow: 0 18px 60px rgba(76, 29, 149, 0.06);
          backdrop-filter: blur(18px);
        }

        .dashboard-panel-enter {
          animation: dashboardPanelEnter 0.34s cubic-bezier(0.22, 1, 0.36, 1) both;
          will-change: transform, opacity;
          transform-origin: center bottom;
        }

        /* محوِ یکدست از پایین به بالا (با translate3d روی GPU؛ بدون reflow و پرش) */
        @keyframes dashboardPanelEnter {
          from { opacity: 0; transform: translate3d(0, 14px, 0); }
          to { opacity: 1; transform: translate3d(0, 0, 0); }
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

        @media (max-width: 640px) {
          .dashboard-card {
            border-radius: 1.25rem;
            box-shadow: 0 12px 34px rgba(76, 29, 149, 0.05);
          }
        }
      `}</style>
    </main>
  );
}

function DashboardTabContent({
  activeView,
  todayStats,
  sourceNeedSlug,
}: {
  activeView: DashboardView;
  todayStats: Array<{ label: string; value: string; icon: LucideIcon; tone: Tone }>;
  sourceNeedSlug: string;
}) {
  switch (activeView) {
    case "products":
      return <ProductsDashboardPanel />;
    case "needs":
      return <NeedsDashboardPanel />;
    case "campaigns":
      return <CampaignsDashboardPanel />;
    case "supports":
      return <SupportsDashboardPanel />;
    case "campaign-tracking":
      return <CampaignTrackingDashboardPanel />;
    case "messages":
      return <MessagesDashboardPanel />;
    case "support":
      return <SupportDashboardPanel />;
    case "invite":
      return <InviteFriendsDashboardPanel />;
    case "saved":
      return <SavedDashboardPanel />;
    case "following":
      return <FollowingDashboardPanel />;
    case "reminders":
      return <RemindersDashboardPanel />;
    case "rewards":
      return <RewardsDashboardPanel />;
    case "payments":
      return <PaymentsDashboardPanel />;
    case "badges":
      return <BadgesDashboardPanel />;
    case "account":
      return <AccountDashboardPanel />;
    case "product-submit":
      return <ProductSubmitForm embedded needSlug={sourceNeedSlug || undefined} />;
    case "need-submit":
      return <NeedSubmitForm embedded />;
    case "idea-submit":
      return <IdeaSubmitForm embedded />;
    case "hamrahi-submit":
      return <CampaignSubmitForm embedded needSlug={sourceNeedSlug || undefined} />;
    case "for-me":
    default:
      return <ForMeDashboardPanel todayStats={todayStats} />;
  }
}

type OverviewMetrics = { products: number; needs: number; campaigns: number; paymentsCount: number; paymentsTotal: number; discussions: number; replies: number; interactions: number; unreadNotifications: number; todayCount: number };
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
  todayCount: 0,
};

function ForMeDashboardPanel({
  todayStats,
}: {
  todayStats: Array<{ label: string; value: string; icon: LucideIcon; tone: Tone }>;
}) {
  const [metrics, setMetrics] = useState<OverviewMetrics | null>(null);
  const [activity, setActivity] = useState<OverviewActivity[]>([]);

  useEffect(() => {
    let active = true;
    const loadOverview = () => {
      fetch("/api/me/overview", { credentials: "include", cache: "no-store" })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error("overview_failed"))))
        .then((d) => {
          if (!active) return;
          setMetrics(d.metrics ?? EMPTY_OVERVIEW_METRICS);
          setActivity(d.activity ?? []);
        })
        .catch(() => {
          if (!active) return;
          setMetrics(EMPTY_OVERVIEW_METRICS);
          setActivity([]);
        });
    };
    loadOverview();
    window.addEventListener("ravaj:notifications-changed", loadOverview);
    window.addEventListener("ravaj:notifications-sync", loadOverview);
    return () => {
      active = false;
      window.removeEventListener("ravaj:notifications-changed", loadOverview);
      window.removeEventListener("ravaj:notifications-sync", loadOverview);
    };
  }, []);

  // متریک‌های واقعیِ نوار خوش‌آمد
  const realStats = metrics
    ? [
        { label: "گفت‌وگوهای من", value: toFa(metrics.discussions), icon: MessageCircle, tone: "violet" as Tone },
        { label: "اعلان نخوانده", value: toFa(metrics.unreadNotifications), icon: Bell, tone: "sky" as Tone },
        { label: "پرداخت موفق", value: toFa(metrics.paymentsCount), icon: WalletCards, tone: "emerald" as Tone },
        { label: "تعامل‌های من", value: toFa(metrics.interactions), icon: Heart, tone: "orange" as Tone },
      ]
    : todayStats;

  return (
    <div className="dashboard-panel-enter space-y-6">
      <WelcomeHero stats={realStats} todayCount={metrics ? metrics.todayCount : null} />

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
    <SectionShell title="فعالیت اخیر" subtitle="آخرین کارهایی که در رواج انجام داده‌ای." icon={Bell}>
      {activity.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm font-bold text-slate-400">
          هنوز فعالیتی ثبت نشده. با حمایت، گفت‌وگو یا پرداخت، اینجا پر می‌شود.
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


function ForMeCompactActions() {
  // میان‌برهای «دسترسی سریع» را از سرور می‌خوانیم؛ کاربر خودش می‌تواند تا MAX_SHORTCUTS مورد انتخاب کند.
  const [views, setViews] = useState<ShortcutView[] | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/me/shortcuts", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setViews(Array.isArray(d.shortcuts) && d.shortcuts.length > 0 ? (d.shortcuts as ShortcutView[]) : DEFAULT_SHORTCUTS);
      })
      .catch(() => {
        if (active) setViews(DEFAULT_SHORTCUTS);
      });
    return () => {
      active = false;
    };
  }, []);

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
          شخصی‌سازی
        </button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {views === null
          ? Array.from({ length: MAX_SHORTCUTS }).map((_, i) => (
              <div key={i} className="h-[66px] animate-pulse rounded-2xl bg-slate-100" />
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
                  className="group flex items-center gap-3 rounded-2xl px-3 py-3 text-right transition hover:bg-violet-50"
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
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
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
      const res = await fetch("/api/me/shortcuts", {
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
          تا {toFa(MAX_SHORTCUTS)} بخش انتخاب کن تا اینجا میان‌بر بسازی. ({toFa(selected.length)}/{toFa(MAX_SHORTCUTS)})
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
    { title: "محصولات من", value: metrics ? toFa(metrics.products) : "…", detail: "محصول‌هایی که ثبت کرده‌ای", icon: Box, tone: "violet" as Tone, href: "/me?view=products" },
    { title: "نیازهای من", value: metrics ? toFa(metrics.needs) : "…", detail: "نیازهای ثبت‌شده توسط تو", icon: Target, tone: "violet" as Tone, href: "/me?view=needs" },
    { title: "ایده‌ها و همراهی‌ها", value: metrics ? toFa(metrics.campaigns) : "…", detail: "کمپین‌های همراهی تو", icon: Lightbulb, tone: "orange" as Tone, href: "/me?view=campaigns" },
    { title: "پرداخت‌های من", value: metrics ? toFa(metrics.paymentsCount) : "…", detail: `${metrics ? toFa(metrics.paymentsTotal) : "۰"} تومان حمایت موفق`, icon: WalletCards, tone: "emerald" as Tone, href: "/me?view=payments" },
  ];

  return (
    <section className="grid gap-4 sm:grid-cols-2">
      {cards.map((item) => {
        const Icon = item.icon;
        const tone = toneClasses[item.tone];

        return (
          <Link
            key={item.title}
            href={item.href}
            onClick={(event) => handleDashboardLinkClick(item.href, event)}
            className="group min-h-[190px] rounded-[2rem] border border-violet-100 bg-white p-5 text-right shadow-[0_14px_38px_rgba(76,29,149,0.045)] transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_18px_46px_rgba(76,29,149,0.07)] lg:p-6"
          >
            <div className="mb-5 flex items-center justify-between">
              <span className={cn("grid h-14 w-14 place-items-center rounded-3xl", tone.soft, tone.text)}>
                <Icon className="h-7 w-7" />
              </span>
              <span className={cn("text-3xl font-black", tone.text)}>{item.value}</span>
            </div>
            <p className="text-lg font-black text-slate-950">{item.title}</p>
            <p className="mt-2 text-sm font-bold leading-7 text-slate-500">{item.detail}</p>
            <span className="mt-5 inline-flex items-center gap-2 text-sm font-black text-violet-700">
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


type WorkItem = {
  title: string;
  subtitle: string;
  status: string;
  meta: string;
  icon: LucideIcon;
  tone: Tone;
  action: string;
};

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
          <span className="mb-3 inline-flex max-w-full items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700">
            <Icon className="h-4 w-4 shrink-0" />
            <span className="truncate">{eyebrow}</span>
          </span>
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
    <div className="grid gap-3 min-[520px]:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => {
        const Icon = item.icon;
        const tone = toneClasses[item.tone];

        return (
          <article key={item.label} className="dashboard-card p-4 text-right">
            <div className="mb-4 flex items-center justify-between">
              <span className={cn("grid h-11 w-11 place-items-center rounded-2xl", tone.soft, tone.text)}>
                <Icon className="h-5 w-5" />
              </span>
              <span className={cn("h-2.5 w-2.5 rounded-full", tone.dot)} />
            </div>
            <p className="text-xs font-bold text-slate-500">{item.label}</p>
            <p className={cn("mt-2 text-2xl font-black", tone.text)}>{item.value}</p>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{item.detail}</p>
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
function CardHoverActions({ onEdit, onDelete, editLabel = "مدیریت" }: { onEdit: (e: ReactMouseEvent<HTMLButtonElement>) => void; onDelete: (e: ReactMouseEvent<HTMLButtonElement>) => void; editLabel?: string }) {
  return (
    <div className="absolute left-5 top-14 z-20 flex -translate-x-2 translate-y-1 scale-95 gap-2 opacity-0 transition-all duration-300 ease-out focus-within:translate-x-0 focus-within:translate-y-0 focus-within:scale-100 focus-within:opacity-100 group-hover:translate-x-0 group-hover:translate-y-0 group-hover:scale-100 group-hover:opacity-100">
      <HoverActionButton label={editLabel} icon={Pencil} onClick={onEdit} />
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


function StatusList({
  items,
}: {
  items: Array<{ title: string; description: string; status: string; tone: Tone; icon: LucideIcon }>;
}) {
  return (
    <div className="space-y-3">
      {items.map((item) => {
        const Icon = item.icon;
        const tone = toneClasses[item.tone];

        return (
          <article key={item.title} className="grid gap-3 rounded-3xl border border-violet-100 bg-white p-3 text-right transition hover:bg-violet-50/35 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
            <span className={cn("grid h-10 w-10 place-items-center rounded-2xl", tone.soft, tone.text)}>
              <Icon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-black text-slate-950">{item.title}</p>
              <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{item.description}</p>
            </div>
            <span className={cn("w-fit rounded-full px-3 py-1 text-[11px] font-black", tone.soft, tone.text)}>
              {item.status}
            </span>
          </article>
        );
      })}
    </div>
  );
}

type ProductSortMode = "latest" | "needsAction" | "published" | "requests";

const PRODUCT_TAGLINE_MAX_LENGTH = 60;
const PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH = 180;
const PRODUCT_DESCRIPTION_MAX_LENGTH = 2000;

type ProductDashboardItem = WorkItem & {
  updatedAt: number;
  requests: number;
  priority: number;
  slug: string;
  name: string;
  tagline: string;
  shortDescription: string;
  category: string;
  stage: string;
  description: string;
  rawStatus: string;
  needsEditNote: string;
  views: number;
  saves: number;
  reactions: number;
  discussions: number;
  supports: number;
  followers: number;
  cover: string;
  iconImage: string;
  videoUrl: string;
  gallery: ProductGalleryItem[];
  badges: ProductBadgeItem[];
  updates: ProductUpdateItem[];
  relatedProducts: string[];
  website: string;
  demoUrl: string;
  purchaseUrl: string;
  platform: string;
  language: string;
  accessModel: string;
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
  relatedLinks: string;
  notes: string;
  createdAtISO: string;
};

type ProductManageDiscussion = {
  id: string;
  user: string;
  role: string;
  question: string;
  likes: number;
  time: string;
  replies: Array<{ user: string; role: string; text: string }>;
};

type ProductGalleryItem = { src: string; alt?: string; title?: string; type?: string };
type ProductBadgeItem = { title: string; description?: string; imageUrl?: string; link?: string; type?: string };
type ProductUpdateItem = { id?: string; title: string; type: string; date: string; description: string };
type ProductFaqItem = { question: string; answer: string };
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


const PRODUCT_EDIT_CATEGORIES = ["اپلیکیشن موبایل", "وب‌سایت و SaaS", "ابزار دیجیتال", "محصول فیزیکی", "خدمات", "سخت‌افزار", "آموزش و محتوا"];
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
  "آموزش و محتوا": ["آموزش", "محتوا", "مهارت‌آموزی"],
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

function hasExplicitProductBadgeFields(record: Record<string, unknown>): boolean {
  return ["description", "desc", "imageUrl", "image", "src", "url", "link", "href", "type"].some((key) => Object.prototype.hasOwnProperty.call(record, key));
}

function normalizeProductBadgesForDashboard(value: unknown): ProductBadgeItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item): ProductBadgeItem | null => {
      // رشته‌ها و آبجکت‌های فقط-title از تگ‌های قدیمی محصول می‌آیند و نشان واقعی نیستند.
      if (!item || typeof item !== "object" || Array.isArray(item)) return null;
      const record = item as Record<string, unknown>;
      const title = typeof record.title === "string" ? record.title.trim() : typeof record.name === "string" ? record.name.trim() : "";
      if (!title || !hasExplicitProductBadgeFields(record)) return null;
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

function normalizeProductUpdatesForDashboard(value: unknown): ProductUpdateItem[] {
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
        date: typeof record.date === "string" && record.date.trim() ? record.date.trim() : "امروز",
        description,
      };
    })
    .filter((item): item is ProductUpdateItem => item !== null);
}


function normalizeProductFaqForDashboard(value: unknown): ProductFaqItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item): ProductFaqItem | null => {
      if (!item || typeof item !== "object" || Array.isArray(item)) return null;
      const record = item as Record<string, unknown>;
      const question = typeof record.question === "string" ? record.question.trim() : "";
      const answer = typeof record.answer === "string" ? record.answer.trim() : "";
      if (!question || !answer) return null;
      return { question, answer };
    })
    .filter((item): item is ProductFaqItem => item !== null);
}

function dashboardListFromText(value: string): string[] {
  return value
    .split(/[\n\r،,؛;]/g)
    .map((item) => item.trim())
    .filter(Boolean);
}

function dashboardTextFromList(value: string[]): string {
  return value.join("\n");
}

function dashboardNumericText(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/\D/g, "");
}

function dashboardBoolean(value: unknown, fallback = false): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function dashboardStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => (typeof item === "string" ? item.trim() : String(item ?? "").trim())).filter(Boolean);
  if (typeof value === "string") return dashboardListFromText(value);
  return [];
}

function dashboardTextValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function productEditValuesSignature(values: ProductEditValues) {
  return JSON.stringify({
    ...values,
    tags: [...values.tags].map((item) => item.trim()).filter(Boolean).sort(),
    contactMethods: [...values.contactMethods].map((item) => item.trim()).filter(Boolean).sort(),
    features: [...values.features].map((item) => item.trim()).filter(Boolean).sort(),
    suitableFor: [...values.suitableFor].map((item) => item.trim()).filter(Boolean).sort(),
    relatedProducts: [...values.relatedProducts].map((item) => item.trim()).filter(Boolean).sort(),
    faq: values.faq.map((item) => ({ question: item.question.trim(), answer: item.answer.trim() })),
    badges: values.badges.map((item) => ({
      title: item.title.trim(),
      type: item.type?.trim() || "",
      description: item.description?.trim() || "",
      imageUrl: item.imageUrl?.trim() || "",
      link: item.link?.trim() || "",
    })),
  });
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

function productTextFromList(value?: Array<string | ProductBadgeItem>): string {
  return (value ?? []).map((item) => typeof item === "string" ? item : item.title).join("، ");
}

function normalizeProductGallery(value: unknown, fallbackTitle: string): ProductGalleryItem[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const next: ProductGalleryItem[] = [];
  value.forEach((item, index) => {
    if (!item || typeof item !== "object") return;
    const record = item as { src?: unknown; url?: unknown; alt?: unknown; title?: unknown; type?: unknown };
    const src = typeof record.src === "string" ? record.src.trim() : typeof record.url === "string" ? record.url.trim() : "";
    if (!src || seen.has(src)) return;
    seen.add(src);
    next.push({
      src,
      alt: typeof record.alt === "string" && record.alt.trim() ? record.alt.trim() : fallbackTitle,
      title: typeof record.title === "string" && record.title.trim() ? record.title.trim() : `تصویر ${index + 1}`,
      type: typeof record.type === "string" && record.type.trim() ? record.type.trim() : "image",
    });
  });
  return next;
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

// صفحهٔ مدیریتِ واقعیِ یک محصول (جایگزینِ EntityDetailPanelِ ساختگی) — آمار، فیلدها،
// چک‌لیستِ کاملی و گفت‌وگوهای واقعیِ همان محصول را نشان می‌دهد.
function ProductManageDetail({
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
  const [relatedProducts, setRelatedProducts] = useState<string[]>(item.relatedProducts ?? []);
  const [relatedProductsDraft, setRelatedProductsDraft] = useState<string[]>(item.relatedProducts ?? []);
  const [relatedProductSearch, setRelatedProductSearch] = useState("");
  const [relatedProductOptions, setRelatedProductOptions] = useState<ProductOptionItem[]>([]);
  const [relatedProductsLoading, setRelatedProductsLoading] = useState(true);
  const [savingRelatedProducts, setSavingRelatedProducts] = useState(false);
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
  const [relatedProductDraft, setRelatedProductDraft] = useState("");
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
    fetch(`/api/products/${encodeURIComponent(item.slug)}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const p = (d.product ?? {}) as Record<string, unknown>;
        const gallery = normalizeProductGallery(p.gallery, item.name);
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
      .catch(() => {});

    setRelatedProductsLoading(true);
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
    return () => { active = false; };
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

  async function persistFaqChanges(nextFaq: ProductFaqItem[], successTitle: string) {
    if (savingProductChanges) return false;
    const normalizedFaq = normalizeProductEditValues({ ...editValues, faq: nextFaq }).faq;
    const previousValues = savedEditValues;
    setProductEditError(null);
    setSavingProductChanges(true);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(item.slug)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ faq: normalizedFaq }),
      });
      if (!res.ok) {
        setEditValues(previousValues);
        setProductEditError("ثبت تغییرات پرسش‌های متداول ناموفق بود. دوباره تلاش کن.");
        showDashboardToast({ type: "error", title: "ثبت تغییرات FAQ ناموفق بود" });
        return false;
      }
      const nextValues = normalizeProductEditValues({ ...previousValues, ...editValues, faq: normalizedFaq });
      setSavedEditValues(nextValues);
      setEditValues(nextValues);
      onMediaSaved?.({ faq: normalizedFaq });
      showDashboardToast({ type: "success", title: successTitle });
      return true;
    } catch {
      setEditValues(previousValues);
      setProductEditError("خطا در ارتباط با سرور برای ثبت تغییرات پرسش‌های متداول.");
      showDashboardToast({ type: "error", title: "ثبت تغییرات FAQ ناموفق بود" });
      return false;
    } finally {
      setSavingProductChanges(false);
    }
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

  function addRelatedProductDraft() {
    const value = relatedProductDraft.trim();
    if (!value || editValues.relatedProducts.includes(value) || editValues.relatedProducts.length >= 8) return;
    setEditField("relatedProducts", [...editValues.relatedProducts, value]);
    setRelatedProductDraft("");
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
      const up = await fetch("/api/upload", { method: "POST", body: fd, credentials: "include" });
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
      const up = await fetch("/api/upload", { method: "POST", body: fd, credentials: "include" });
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
        const up = await fetch("/api/upload", { method: "POST", body: fd, credentials: "include" });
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

  async function saveBadges(nextBadges: ProductBadgeItem[]) {
    setMediaError(null);
    setBadges(nextBadges);
    onMediaSaved?.({ badges: nextBadges });
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(item.slug)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ badges: nextBadges }),
      });
      if (!res.ok) {
        setMediaError("ذخیره تغییرات نشان‌ها ناموفق بود. دوباره تلاش کن.");
        return false;
      }
      showDashboardToast({ type: "success", title: "نشان‌های محصول ذخیره شدند" });
      return true;
    } catch {
      setMediaError("خطا در ارتباط با سرور برای ذخیره نشان‌ها.");
      return false;
    }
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
      const up = await fetch("/api/upload", { method: "POST", body: fd, credentials: "include" });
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

  async function saveRelatedProducts(nextRelatedProducts: string[]) {
    const unique = Array.from(new Set(nextRelatedProducts.map((slug) => slug.trim()).filter(Boolean)));
    setSavingRelatedProducts(true);
    setMediaError(null);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(item.slug)}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ relatedProducts: unique }),
      });
      if (!res.ok) {
        setMediaError("ذخیره محصولات مرتبط ناموفق بود.");
        return;
      }
      setRelatedProducts(unique);
      setRelatedProductsDraft(unique);
      onMediaSaved?.({ relatedProducts: unique });
      showDashboardToast({ type: "success", title: "محصولات مرتبط ذخیره شدند" });
    } catch {
      setMediaError("خطا در ذخیره محصولات مرتبط.");
    } finally {
      setSavingRelatedProducts(false);
    }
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
    if (!text) return;
    setSendingReply(true);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(item.slug)}/discussions/${discussionId}/replies`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, user: user?.name ?? "سازنده", role: "سازنده" }),
      });
      if (res.ok) {
        setDiscussions((ds) => ds.map((d) => (d.id === discussionId ? { ...d, replies: [...d.replies, { user: user?.name ?? "سازنده", role: "سازنده", text }] } : d)));
        showDashboardToast({ type: "success", title: "پاسخ ارسال شد" });
        setReplyText("");
        setReplyOpen(null);
      }
    } catch { /* بی‌صدا */ } finally {
      setSendingReply(false);
    }
  }

  async function deleteMessage(discussionId: string) {
    setDeletingId(discussionId);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(item.slug)}/discussions/${discussionId}`, { method: "DELETE", credentials: "include" });
      if (res.ok) {
        setDiscussions((ds) => ds.filter((d) => d.id !== discussionId));
        showDashboardToast({ type: "success", title: "گفت‌وگو حذف شد" });
      } else {
        showDashboardToast({ type: "error", title: "حذف گفت‌وگو ناموفق بود" });
      }
    } catch { /* بی‌صدا */ } finally {
      setDeletingId(null);
      setConfirmDelMsg(null);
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
    { label: "بازدید", value: toFa(item.views), icon: TrendingUp, tone: "violet" as Tone },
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
  const relatedProductsChanged = relatedProductsDraft.slice().sort().join("|") !== relatedProducts.slice().sort().join("|");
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
    <div className="dashboard-panel-enter space-y-5">
      <UploadRulesDialog rule={uploadRule?.rule ?? null} onClose={() => setUploadRule(null)} onContinue={() => uploadRule?.onContinue()} />
      <section className="dashboard-card overflow-hidden p-4 sm:p-5 lg:p-6">
        <button type="button" onClick={onBack} className="mb-4 inline-flex items-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-50">
          <ArrowLeft className="h-4 w-4 rotate-180" /> بازگشت به لیست
        </button>
        <div className="flex min-w-0 flex-col justify-between gap-4 xl:flex-row xl:items-center">
          <div className="flex min-w-0 items-start gap-3 sm:gap-4">
            <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-[26px] bg-violet-50 text-violet-700">
              {iconImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={iconImage} alt={`آیکون ${item.name}`} className="h-full w-full object-cover" />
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

      <section className="grid gap-3 min-[520px]:grid-cols-3 xl:grid-cols-6">
        {stats.map((st) => {
          const t = toneClasses[st.tone];
          const StIcon = st.icon;
          return (
            <article key={st.label} className="dashboard-card p-3 text-right sm:p-4">
              <span className={cn("mb-3 grid h-10 w-10 place-items-center rounded-2xl", t.soft, t.text)}><StIcon className="h-5 w-5" /></span>
              <p className="text-2xl font-black text-slate-950">{st.value}</p>
              <p className="mt-1 text-xs font-bold text-slate-500">{st.label}</p>
            </article>
          );
        })}
      </section>

      <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <SectionShell title="ویرایش اطلاعات محصول" icon={ClipboardList}>
            <div className="space-y-4">
              {productEditError ? <p className="rounded-2xl bg-rose-50 px-3 py-2.5 text-[11px] font-black text-rose-600 ring-1 ring-rose-100">{productEditError}</p> : null}

              <div className="grid gap-3 md:grid-cols-2">
                  <DashboardEditInput label="نام محصول" value={editValues.name} onChange={(v) => setEditField("name", v)} />
                  <DashboardEditSelect label="دسته‌بندی" value={editValues.category} onChange={(v) => setEditField("category", v)} options={PRODUCT_EDIT_CATEGORIES} placeholder="انتخاب دسته‌بندی" />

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
            <div className="grid gap-3 lg:grid-cols-2">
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
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={iconImage} alt={`آیکون ${item.name}`} className="h-24 w-24 rounded-[28px] object-cover shadow-lg shadow-violet-100" />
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
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cover} alt={item.name} className="h-40 w-full object-cover" />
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
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                <input dir="ltr" value={manualGalleryUrls} onChange={(e) => setManualGalleryUrls(e.target.value)} placeholder="https://example.com/one.webp, https://example.com/two.jpg" className="h-11 rounded-2xl border border-slate-200 bg-white px-3 text-left text-xs font-bold text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
                <button type="button" disabled={savingMedia !== null || !manualGalleryUrls.trim()} onClick={addManualGalleryUrls} className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-xs font-black text-white transition hover:bg-violet-800 disabled:opacity-50">
                  <Plus className="h-4 w-4" /> افزودن URL
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {gallery.length ? gallery.map((g) => (
                  <div key={g.src} className="group relative overflow-hidden rounded-2xl bg-white ring-1 ring-slate-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={g.src} alt={g.alt || item.name} className="h-28 w-full object-cover transition duration-500 group-hover:scale-105" />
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
                      <div className="mt-2.5 flex items-end gap-2">
                        <textarea value={replyText} onChange={(e) => setReplyText(e.target.value)} rows={2} placeholder="پاسخت را بنویس…" className="min-h-[44px] flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-semibold leading-6 text-slate-700 outline-none transition focus:border-violet-300 focus:bg-white focus:ring-4 focus:ring-violet-100" />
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
                        <img src={badgeDraft.imageUrl} alt={badgeDraft.title || "تصویر نشان"} className="h-full w-full object-cover" />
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
                          {badge.imageUrl ? <img src={badge.imageUrl} alt={badge.title} className="h-full w-full object-cover" /> : "🏆"}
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
                        {thumb ? <img src={thumb} alt={option.name} className="h-full w-full object-cover" /> : option.name.slice(0, 2)}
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
                <div className="grid gap-2.5 md:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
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

        <div className="space-y-5">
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
                <div key={f.label} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white px-3.5 py-2.5">
                  <span className="shrink-0 text-xs font-bold text-slate-400">{f.label}</span>
                  <span className="truncate text-xs font-black text-slate-800" dir={f.label === "نشانی صفحه" ? "ltr" : "rtl"}>{f.value}</span>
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

function ProductsDashboardPanel() {
  const [sortMode, setSortMode] = useState<ProductSortMode>("needsAction");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<ProductDashboardItem | null>(null);
  const [confirmDel, setConfirmDel] = useState<ProductDashboardItem | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<ProductDashboardItem | null>(null);
  const perPage = 6;

  const [products, setProducts] = useState<ProductDashboardItem[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);

  useEffect(() => {
    if (!selectedProduct) return;
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "auto" });
    });
  }, [selectedProduct?.slug]);

  useEffect(() => {
    let active = true;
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
    fetch("/api/me/products", { credentials: "include" })
      .then((r) => r.json())
      .then((d: { products?: Array<{ slug: string; title: string; tagline?: string; shortDescription?: string; description?: string; category?: string; stage?: string; status: string; needsEditNote?: string; viewCount?: number; saveCount?: number; reactionCount?: number; discussionCount?: number; supportCount?: number; followerCount?: number; cover?: string; icon?: string; videoUrl?: string; gallery?: ProductGalleryItem[]; badges?: unknown; relatedProducts?: string[]; updates?: unknown; features?: unknown; suitableFor?: unknown; faq?: unknown; tags?: unknown; contactMethods?: unknown; email?: string; telegram?: string; socialNetwork?: string; socialUrl?: string; phone?: string; allowVotes?: boolean; allowDiscussions?: boolean; allowSupport?: boolean; website?: string; demoUrl?: string; purchaseUrl?: string; platform?: string; language?: string; accessModel?: string; launchAt?: string; scheduledAt?: string; price?: string; priceNote?: string; problem?: string; solution?: string; competitiveAdvantage?: string; businessModel?: string; targetMarkets?: string; relatedLinks?: string; notes?: string; createdAt?: string }> }) => {
        if (!active) return;
        const mapped: ProductDashboardItem[] = (d.products ?? []).map((p, i) => {
          const s = STATUS_FA[p.status] ?? { label: p.status, tone: "violet" as Tone, action: "مشاهده" };
          return {
            title: p.title,
            subtitle: p.tagline || p.category || "محصول رواج",
            status: s.label,
            meta: `${(p.viewCount ?? 0).toLocaleString("fa-IR")} بازدید · ${(p.saveCount ?? 0).toLocaleString("fa-IR")} ذخیره · ${(p.discussionCount ?? 0).toLocaleString("fa-IR")} گفت‌وگو`,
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
            views: p.viewCount ?? 0,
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
        setProducts(mapped);
        setProductsLoading(false);
      })
      .catch(() => active && setProductsLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const sortOptions: Array<{ value: ProductSortMode; label: string; hint: string }> = [
    { value: "needsAction", label: "نیازمند اقدام", hint: "اول نقص‌ها" },
    { value: "latest", label: "جدیدترین", hint: "آخرین تغییر" },
    { value: "requests", label: "بیشترین گفت‌وگو", hint: "بر اساس گفت‌وگوها" },
    { value: "published", label: "منتشرشده‌ها", hint: "فعال‌ها اول" },
  ];

  const sortedProducts = [...products].sort((a, b) => {
    if (sortMode === "needsAction") {
      return b.priority - a.priority;
    }

    if (sortMode === "latest") {
      return a.updatedAt - b.updatedAt;
    }

    if (sortMode === "requests") {
      return b.requests - a.requests;
    }

    const score = (item: ProductDashboardItem) => (item.status === "منتشر شده" ? 2 : item.status === "در انتظار تأیید" ? 1 : 0);
    return score(b) - score(a);
  });

  const pageCount = Math.max(1, Math.ceil(sortedProducts.length / perPage));
  const safePage = Math.min(page, pageCount);
  const pagedProducts = sortedProducts.slice((safePage - 1) * perPage, safePage * perPage);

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
    const previousProducts = products;
    const previousSelectedProduct = selectedProduct;
    setProducts((ps) => ps.map((p) => (p.slug === slug ? patchFields(p, vals) : p)));
    setSelectedProduct((sp) => (sp && sp.slug === slug ? patchFields(sp, vals) : sp));
    setEditing(null);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(slug)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: vals.name,
          tagline: vals.tagline,
          shortDescription: vals.shortDescription,
          description: vals.description,
          category: vals.category,
          platform: vals.platform,
          language: vals.language,
          accessModel: vals.accessModel,
          website: vals.website,
        }),
      });
      const responseBody = await res.json().catch(() => null) as { error?: string } | null;
      if (!res.ok) throw new Error(responseBody?.error || "ذخیره تغییرات نیاز ناموفق بود.");
      showDashboardToast({ type: "success", title: "تغییرات محصول ذخیره شد" });
    } catch {
      setProducts(previousProducts);
      setSelectedProduct(previousSelectedProduct);
      showDashboardToast({ type: "error", title: "ذخیره محصول ناموفق بود", description: "لطفاً اتصال اینترنت را بررسی کن و دوباره تلاش کن." });
    }
  };

  const doDelete = () => {
    if (!confirmDel) return;
    const slug = confirmDel.slug;
    const previousProducts = products;
    const previousSelectedProduct = selectedProduct;
    setConfirmDel(null);
    setSelectedProduct((sp) => (sp && sp.slug === slug ? null : sp));
    setRemoving(slug);
    window.setTimeout(() => {
      setProducts((ps) => ps.filter((p) => p.slug !== slug));
      setRemoving(null);
      fetch(`/api/products/${encodeURIComponent(slug)}`, { method: "DELETE", credentials: "include" })
        .then((res) => {
          if (!res.ok) throw new Error("delete failed");
          showDashboardToast({ type: "success", title: "محصول حذف شد" });
        })
        .catch(() => {
          setProducts(previousProducts);
          setSelectedProduct(previousSelectedProduct);
          showDashboardToast({ type: "error", title: "حذف محصول ناموفق بود" });
        });
    }, 230);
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

  if (selectedProduct) {
    return (
      <>
        <ProductManageDetail
          item={selectedProduct}
          onBack={() => setSelectedProduct(null)}
          onDelete={() => setConfirmDel(selectedProduct)}
          onMediaSaved={(media) => {
            const slug = selectedProduct.slug;
            setProducts((ps) => ps.map((p) => (p.slug === slug ? { ...p, ...media } : p)));
            setSelectedProduct((sp) => (sp ? { ...sp, ...media } : sp));
          }}
        />
        {productModals}
      </>
    );
  }

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="مدیریت محصولات"
        title="محصولات من"
        subtitle="همه محصول‌هایی که ثبت کرده‌ای، وضعیت بررسی، بازدید، واکنش‌ها و کارهای لازم برای انتشار اینجا مدیریت می‌شوند."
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
        <div className="mb-5 rounded-[1.4rem] border border-violet-100 bg-violet-50/35 p-2.5">
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {sortOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => changeSort(option.value)}
                className={cn(
                  "cursor-pointer rounded-2xl px-3 py-3 text-right transition-all duration-300",
                  sortMode === option.value
                    ? "bg-white text-violet-700 shadow-[0_10px_24px_rgba(76,29,149,0.08)]"
                    : "text-slate-500 hover:bg-white/70 hover:text-violet-700",
                )}
              >
                <span className="block text-sm font-black">{option.label}</span>
                <span className="mt-1 block text-[11px] font-bold opacity-70">{option.hint}</span>
              </button>
            ))}
          </div>
        </div>

        {productsLoading ? (
          <p className="py-8 text-center text-sm font-bold text-slate-400">در حال بارگذاری محصولات تو…</p>
        ) : sortedProducts.length === 0 ? (
          <div className="rounded-[1.4rem] border border-dashed border-violet-200 bg-violet-50/40 px-4 py-10 text-center">
            <p className="text-sm font-black text-slate-700">هنوز محصولی ثبت نکرده‌ای.</p>
            <Link href="/me?view=product-submit" onClick={(event) => handleDashboardLinkClick("/me?view=product-submit", event)} className="mt-3 inline-block rounded-2xl bg-[#35108E] px-5 py-2.5 text-sm font-black text-white transition hover:bg-[#18133D]">
              ثبت محصول جدید
            </Link>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {pagedProducts.map((item) => (
              <div key={item.slug || item.title} className={cn("group relative transition-all duration-200 ease-out", removing === item.slug && "scale-95 opacity-0")}>
                <WorkItemCard item={item} onOpen={() => setSelectedProduct(item)} />
                <CardHoverActions editLabel="مدیریت محصول" onEdit={(e) => { e.stopPropagation(); setSelectedProduct(item); }} onDelete={(e) => { e.stopPropagation(); setConfirmDel(item); }} />
              </div>
            ))}
          </div>
        )}

        {pageCount > 1 ? (
        <div className="mt-5 flex flex-col items-center justify-between gap-3 rounded-[1.4rem] border border-violet-100 bg-white px-4 py-3 sm:flex-row">
          <p className="text-xs font-black text-slate-500">
            نمایش {(safePage - 1) * perPage + 1} تا {Math.min(safePage * perPage, sortedProducts.length)} از {sortedProducts.length} محصول
          </p>

          <div className="flex items-center gap-2">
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

function DashboardStructuredRowsEditor({
  title,
  hint,
  value,
  onChange,
  fields,
  emptyRow,
  addLabel,
}: {
  title: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  fields: DashboardStructuredField[];
  emptyRow: DashboardStructuredRow;
  addLabel: string;
}) {
  const [rows, setRows] = useState<DashboardStructuredRow[]>(() => parseDashboardStructuredRows(value, fields));

  useEffect(() => {
    setRows(parseDashboardStructuredRows(value, fields));
    // fields are intentionally static per editor instance; syncing only on value keeps empty rows usable before typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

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
        <button type="button" onClick={() => setRows((current) => [...current, { ...emptyRow }])} className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-l from-violet-700 to-violet-600 px-4 text-[11px] font-black text-white shadow-sm shadow-violet-100 transition hover:-translate-y-0.5 hover:shadow-md">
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

  useEffect(() => { setRows(parseNeedTimelineEditorRows(value)); }, [value]);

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

function NeedsDashboardPanel() {
  const [needs, setNeeds] = useState<MyNeed[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<MyNeed | null>(null);
  const [confirmDel, setConfirmDel] = useState<MyNeed | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [selectedNeed, setSelectedNeed] = useState<MyNeed | null>(null);
  const [needQuery, setNeedQuery] = useState("");
  const [needStatus, setNeedStatus] = useState<"all" | "live" | "review">("all");

  useEffect(() => {
    let active = true;
    fetch("/api/me/needs", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setNeeds((d.needs ?? []).map((n: MyNeed) => ({ ...n, cover: n.cover ?? "" })));
        setLoading(false);
      })
      .catch(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const saveEdit = async (vals: Record<string, string>) => {
    if (!editing) return;
    const slug = editing.slug;
    const previousNeeds = needs;
    const previousSelectedNeed = selectedNeed;
    setNeeds((ns) => ns.map((n) => (n.slug === slug ? { ...n, title: vals.title, description: vals.description, subtitle: vals.description.slice(0, 120), category: vals.category } : n)));
    setSelectedNeed((s) => (s && s.slug === slug ? { ...s, title: vals.title, description: vals.description, subtitle: vals.description.slice(0, 120), category: vals.category } : s));
    setEditing(null);
    try {
      const res = await fetch(`/api/needs/${encodeURIComponent(slug)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ title: vals.title, description: vals.description, category: vals.category }),
      });
      const responseBody = await res.json().catch(() => null) as { error?: string } | null;
      if (!res.ok) throw new Error(responseBody?.error || "ذخیره تغییرات نیاز ناموفق بود.");
      showDashboardToast({ type: "success", title: "نیاز ذخیره شد" });
    } catch {
      setNeeds(previousNeeds);
      setSelectedNeed(previousSelectedNeed);
      showDashboardToast({ type: "error", title: "ذخیره نیاز ناموفق بود" });
    }
  };

  const doDelete = () => {
    if (!confirmDel) return;
    const slug = confirmDel.slug;
    const previousNeeds = needs;
    const previousSelectedNeed = selectedNeed;
    setConfirmDel(null);
    setRemoving(slug);
    window.setTimeout(() => {
      setNeeds((ns) => ns.filter((n) => n.slug !== slug));
      setSelectedNeed((s) => (s && s.slug === slug ? null : s));
      setRemoving(null);
      fetch(`/api/needs/${encodeURIComponent(slug)}`, { method: "DELETE", credentials: "include" })
        .then((res) => {
          if (!res.ok) throw new Error("delete failed");
          showDashboardToast({ type: "success", title: "نیاز حذف شد" });
        })
        .catch(() => {
          setNeeds(previousNeeds);
          setSelectedNeed(previousSelectedNeed);
          showDashboardToast({ type: "error", title: "حذف نیاز ناموفق بود" });
        });
    }, 230);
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
  const { page, setPage, pageCount, pageItems, total } = usePaginated(filteredNeeds, 9);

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
        <div className="mb-5 rounded-3xl border border-violet-100 bg-gradient-to-l from-violet-50/80 to-white p-3 sm:p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative min-w-0 flex-1 lg:max-w-lg">
            <input
              type="text"
              value={needQuery}
              placeholder="جستجو در نیازهای ثبت‌شده..."
              className="h-12 w-full rounded-2xl border border-violet-100 bg-white pl-11 pr-4 text-sm font-bold placeholder:text-slate-400 focus:border-violet-400 focus:outline-none focus:ring-4 focus:ring-violet-100"
              onChange={(e) => setNeedQuery(e.target.value)}
            />
            <Search className="absolute left-4 top-4 h-4 w-4 text-slate-400" />
          </div>
          <div className="flex flex-wrap gap-2">
            {([
              { value: "all", label: "همه", count: needs.length },
              { value: "live", label: "منتشرشده", count: needs.filter((need) => need.status === "published" || need.status === "approved").length },
              { value: "review", label: "در حال بررسی", count: needs.filter((need) => need.status !== "published" && need.status !== "approved").length },
            ] as const).map((filter) => (
              <button key={filter.value} type="button" onClick={() => { setNeedStatus(filter.value); setPage(1); }} className={cn("inline-flex h-10 items-center gap-2 rounded-2xl px-3.5 text-[11px] font-black transition", needStatus === filter.value ? "bg-violet-600 text-white shadow-lg shadow-violet-100" : "bg-white text-slate-500 ring-1 ring-violet-100 hover:bg-violet-50 hover:text-violet-700")}>
                {filter.label}<span className={cn("rounded-full px-1.5 py-0.5 text-[9px]", needStatus === filter.value ? "bg-white/15" : "bg-slate-50")}>{toFa(filter.count)}</span>
              </button>
            ))}
          </div>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-violet-100 pt-3 text-[11px] font-bold text-slate-400"><span>{toFa(filteredNeeds.length)} نتیجه</span><span>{toFa(wants)} حمایت کل</span></div>
        </div>

        {loading ? (
          <CardGridSkeleton />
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
                          <img 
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

            <div className="mt-5">
              <Paginator page={page} pageCount={pageCount} onChange={setPage} total={total} perPage={9} />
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


type MyCampaign = {
  slug: string;
  title: string;
  subtitle: string;
  description?: string;
  category: string;
  gift: string;
  image: string;
  campaignType?: string;
  durationDays: number;
  whyNow?: string;
  risks?: string;
  mediaCount: number;
  rewardCount: number;
  type: string;
  status: string;
  stage: string;
  targetAmount: number;
  currentAmount: number;
  supporterCount: number;
  giftStatus?: string;
  createdAt: string;
};

const GIFT_STATUS_OPTIONS = [
  { value: "pending", label: "در انتظار (هنوز فعال نشده)" },
  { value: "delivering", label: "در حال آماده‌سازی / ارسال" },
  { value: "delivered", label: "تحویل‌شده" },
];
// کارتِ آماریِ کوچک برای صفحاتِ مدیریت.
function ManageStat({ icon: Icon, label, value, tone }: { icon: LucideIcon; label: string; value: string; tone: Tone }) {
  const t = toneClasses[tone];
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 text-center">
      <span className={cn("mx-auto mb-1.5 grid h-8 w-8 place-items-center rounded-xl", t.soft, t.text)}><Icon className="h-4 w-4" /></span>
      <p className="text-[15px] font-black text-slate-900">{value}</p>
      <p className="mt-0.5 text-[10px] font-bold text-slate-400">{label}</p>
    </div>
  );
}

type ManageDiscussion = { id: string; user: string; role: string; question: string; tags: string[]; time: string; replies: { user: string; role: string; text: string; time: string }[] };

// مدیریتِ گفت‌وگوهای یک موجودیت (نیاز/همراهی) از داشبورد: فهرست + پاسخ + حذف.
function EntityDiscussionManager({ basePath, entityLabel }: { basePath: string; entityLabel: string }) {
  const { user } = useCurrentUser();
  const [discussions, setDiscussions] = useState<ManageDiscussion[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyOpen, setReplyOpen] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${basePath}/discussions`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { if (active) setDiscussions(d.discussions ?? []); })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [basePath]);

  async function sendReply(id: string) {
    const text = replyText.trim();
    if (!text) return;
    setSending(true);
    try {
      const res = await fetch(`${basePath}/discussions/${id}/replies`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, user: user?.name ?? "سازنده", role: "سازنده" }),
      });
      if (res.ok) {
        setDiscussions((ds) => ds.map((d) => (d.id === id ? { ...d, replies: [...d.replies, { user: user?.name ?? "سازنده", role: "سازنده", text, time: "همین الان" }] } : d)));
        showDashboardToast({ type: "success", title: "پاسخ ارسال شد" });
        setReplyText("");
        setReplyOpen(null);
      } else {
        showDashboardToast({ type: "error", title: "ارسال پاسخ ناموفق بود" });
      }
    } catch { showDashboardToast({ type: "error", title: "ارسال پاسخ ناموفق بود", description: "اتصال را بررسی کن و دوباره تلاش کن." }); } finally {
      setSending(false);
    }
  }

  async function del(id: string) {
    setDeleting(id);
    try {
      const res = await fetch(`${basePath}/discussions/${id}`, { method: "DELETE", credentials: "include" });
      if (res.ok) {
        setDiscussions((ds) => ds.filter((d) => d.id !== id));
        showDashboardToast({ type: "success", title: "گفت‌وگو حذف شد" });
      } else {
        showDashboardToast({ type: "error", title: "حذف گفت‌وگو ناموفق بود" });
      }
    } catch { showDashboardToast({ type: "error", title: "حذف گفت‌وگو ناموفق بود", description: "اتصال را بررسی کن و دوباره تلاش کن." }); } finally {
      setDeleting(null);
      setConfirmDel(null);
    }
  }

  return (
    <SectionShell title="گفت‌وگوها و پرسش‌ها" subtitle={`پرسش‌های کاربران دربارهٔ این ${entityLabel}؛ می‌توانی پاسخ بدهی یا حذفشان کنی.`} action="" icon={MessageCircle}>
      {loading ? (
        <p className="py-6 text-center text-sm font-bold text-slate-400">در حال بارگذاری گفت‌وگوها…</p>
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

  async function loadConnections() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/needs/${encodeURIComponent(needSlug)}/connections`, {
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
  }

  useEffect(() => {
    void loadConnections();
  }, [needSlug]);

  async function updateConnection(item: ManagedNeedConnection, method: "POST" | "DELETE") {
    const key = `${method}-${item.kind}-${item.slug}`;
    if (busyKey) return;
    setBusyKey(key);
    setError("");
    try {
      const response = await fetch(`/api/needs/${encodeURIComponent(needSlug)}/connections`, {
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

  useEffect(() => {
    const next = normalizeNeedEditValues(needEditValuesFromItem(item));
    setSavedNeedValues(next);
    setNeedValues(next);
    setCover(item.cover ?? "");
    setNeedEditError(null);
    setManageTab("info");
  }, [item.slug]);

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
      setNeedEditError("توضیح کامل نیاز را وارد کن.");
      showDashboardToast({ type: "warning", title: "توضیح کامل نیاز را وارد کن" });
      return;
    }

    setSavingNeedChanges(true);
    setNeedEditError(null);
    try {
      const res = await fetch(`/api/needs/${encodeURIComponent(item.slug)}`, {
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
          currentSolutions: normalized.currentSolutionsText,
          relatedProducts: normalized.relatedProductsText,
          similarNeeds: normalized.similarNeedsText,
          timelineSteps: normalized.timelineStepsText,
          builderUpdateText: normalized.builderUpdateText,
          showTimeline: normalized.showTimeline,
          allowPublic: normalized.allowPublic,
          problem: normalized.problem,
          solution: normalized.solution,
          demoUrl: normalized.demoUrl,
        }),
      });
      const responseBody = await res.json().catch(() => null) as { error?: string } | null;
      if (!res.ok) throw new Error(responseBody?.error || "ذخیره تغییرات نیاز ناموفق بود.");
      setSavedNeedValues(normalized);
      setNeedValues(normalized);
      onNeedSaved?.({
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
      showDashboardToast({ type: "success", title: "تغییرات نیاز ذخیره شد" });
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
      const res = await fetch(`/api/needs/${encodeURIComponent(item.slug)}`, {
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
      const up = await fetch("/api/upload", { method: "POST", body: fd, credentials: "include" });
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
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt={item.title} className="absolute inset-0 h-full w-full object-cover" />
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

        <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto] xl:items-center">
          <ManageStat icon={Heart} label="حمایت کاربران" value={toFa(item.wants)} tone="rose" />
          <ManageStat icon={CheckCircle2} label="حاضر به تست" value={toFa(item.testers)} tone="emerald" />
          <ManageStat icon={CircleDollarSign} label="آماده پرداخت" value={toFa(item.willingToPay ?? 0)} tone="orange" />
          <ManageStat icon={Users} label="دنبال‌کننده" value={toFa(item.followers ?? 0)} tone="violet" />
          <div className="grid gap-2 sm:col-span-2 sm:grid-cols-2 xl:col-span-1 xl:grid-cols-1">
            {isLive ? <Link href={`/needs/${encodeURIComponent(item.slug)}`} className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-violet-600 px-4 text-[11px] font-black text-white transition hover:bg-violet-700"><Globe2 className="h-4 w-4" /> صفحه عمومی</Link> : <span className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-slate-50 px-4 text-[11px] font-black text-slate-400 ring-1 ring-slate-100"><Clock className="h-4 w-4" /> در انتظار تأیید</span>}
            <button type="button" onClick={onDelete} className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-rose-100 bg-white px-4 text-[11px] font-black text-rose-500 transition hover:bg-rose-50"><Trash2 className="h-4 w-4" /> حذف نیاز</button>
          </div>
        </div>
      </section>

      <nav className="dashboard-card grid gap-2 p-2 sm:grid-cols-2 xl:grid-cols-4" aria-label="بخش‌های مدیریت نیاز">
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
                  <DashboardEditTextArea label="شرح کامل نیاز" value={needValues.description} onChange={(v) => setNeedField("description", v)} placeholder="شرایط رخ دادن مسئله و اثر آن را دقیق توضیح بده." maxLength={3000} rows={6} />
                </div>
              </div>
            </NeedManageSection>

            <NeedManageSection title="ارزیابی نیاز" icon={Target}>
              <div className="grid gap-4 md:grid-cols-2">
                <DashboardEditSelect label="فوریت نیاز" value={needValues.urgency} onChange={(v) => setNeedField("urgency", v)} placeholder="میزان فوریت را انتخاب کن" options={[...NEED_URGENCY_OPTIONS]} />
                <DashboardEditInput label="مبلغ مورد انتظار" value={needValues.expectedPrice} onChange={(v) => setNeedField("expectedPrice", dashboardNumericText(v))} placeholder="مثلاً ۳۰۰۰۰۰ تومان" dir="ltr" />
                <DashboardEditInput label="مخاطب نیاز" value={needValues.targetAudience} onChange={(v) => setNeedField("targetAudience", v)} placeholder="مثلاً فروشگاه‌های کوچک آنلاین" maxLength={140} />
                <NeedToggleField title="نمایش عمومی نیاز" checked={needValues.allowPublic} onChange={(checked) => setNeedField("allowPublic", checked)} />
                <div className="md:col-span-2">
                  <NeedTagsEditor value={needValues.tagsText} onChange={(value) => setNeedField("tagsText", value)} />
                </div>
              </div>
            </NeedManageSection>

            <NeedManageSection title="مسئله و راه‌حل" icon={FileText}>
              <div className="grid gap-4 md:grid-cols-2">
                <DashboardEditTextArea label="صورت مسئله" value={needValues.problem} onChange={(v) => setNeedField("problem", v)} placeholder="مشکل دقیق چیست و چه نتیجه نامطلوبی ایجاد می‌کند؟" rows={5} maxLength={700} />
                <DashboardEditTextArea label="راه‌حل پیشنهادی" value={needValues.solution} onChange={(v) => setNeedField("solution", v)} placeholder="راه‌حل مناسب از نظر تو چه شکلی است؟" rows={5} maxLength={700} />
              </div>
            </NeedManageSection>
          </div>

          <aside className="space-y-4 xl:sticky xl:top-24">
            {needChangesPanel}
            <NeedManageSection title="کاور نیاز" icon={ImageIcon}>
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-violet-50/40">
                {cover ? <img src={cover} alt={item.title} className="aspect-[16/10] w-full object-cover" /> : <div className="grid aspect-[16/10] w-full place-items-center text-violet-300"><ImageIcon className="h-11 w-11" /></div>}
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
            <DashboardStructuredRowsEditor title="راه‌حل‌های فعلی کاربران" value={needValues.currentSolutionsText} onChange={(v) => setNeedField("currentSolutionsText", v)} emptyRow={{ title: "", description: "", badge: "" }} addLabel="افزودن راه‌حل" fields={[{ key: "title", label: "عنوان راه‌حل", placeholder: "مثلاً اکسل دستی" }, { key: "description", label: "توضیح کوتاه", placeholder: "کاربرها الان چطور این نیاز را حل می‌کنند؟", type: "textarea" }, { key: "badge", label: "برچسب", placeholder: "فعلی / دستی / گران" }]} />
            <DashboardStructuredRowsEditor title="نیازهای مشابه" value={needValues.similarNeedsText} onChange={(v) => setNeedField("similarNeedsText", v)} emptyRow={{ slug: "" }} addLabel="افزودن نیاز" fields={[{ key: "slug", label: "Slug نیاز منتشرشده", placeholder: "need-slug" }]} />
            <NeedToggleField title="نمایش مسیر در صفحه عمومی" checked={needValues.showTimeline} onChange={(checked) => setNeedField("showTimeline", checked)} />
            <NeedTimelineEditor value={needValues.timelineStepsText} onChange={(v) => setNeedField("timelineStepsText", v)} />
            <NeedManageSection title="آخرین آپدیت سازنده" icon={Bell}>
              <DashboardEditTextArea label="متن آپدیت" value={needValues.builderUpdateText} onChange={(v) => setNeedField("builderUpdateText", v)} placeholder="آخرین خبر از اعتبارسنجی یا ساخت راه‌حل را بنویس." rows={4} maxLength={700} />
            </NeedManageSection>
          </div>

          <aside className="space-y-4 xl:sticky xl:top-24">
            {needChangesPanel}
            <section className="overflow-hidden rounded-3xl border border-violet-100 bg-white shadow-[0_18px_55px_rgba(124,58,237,0.08)]">
              <div className="h-36 bg-gradient-to-br from-violet-100 via-fuchsia-50 to-white">{cover ? <img src={cover} alt={needValues.title} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-violet-300"><ClipboardList className="h-10 w-10" /></div>}</div>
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

// صفحهٔ مدیریتِ یک همراهی در داشبورد: پیشرفت + وضعیتِ تحویلِ هدیه + ثبتِ آپدیت + گفت‌وگوها.
function CampaignManageDetail({ item, onBack, onEdit, onDelete, onGiftStatus }: { item: MyCampaign; onBack: () => void; onEdit: () => void; onDelete: () => void; onGiftStatus: (slug: string, status: string) => void }) {
  const [giftStatus, setGiftStatus] = useState(item.giftStatus ?? "pending");
  const [savingGift, setSavingGift] = useState(false);
  const [updates, setUpdates] = useState<{ id: string; title: string; body: string; timeAgo: string }[]>([]);
  const [upTitle, setUpTitle] = useState("");
  const [upBody, setUpBody] = useState("");
  const [posting, setPosting] = useState(false);
  const pct = item.targetAmount > 0 ? Math.min(100, Math.round((item.currentAmount / item.targetAmount) * 100)) : 0;
  const isLive = item.status === "published" || item.status === "approved";
  const createdFa = item.createdAt ? new Date(item.createdAt).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" }) : "—";

  useEffect(() => {
    let active = true;
    fetch(`/api/hamrahi/${encodeURIComponent(item.slug)}/updates`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { if (active) setUpdates(d.updates ?? []); })
      .catch(() => {});
    return () => { active = false; };
  }, [item.slug]);

  async function changeGift(status: string) {
    if (savingGift || status === giftStatus) return;
    const previousStatus = giftStatus;
    setSavingGift(true);
    setGiftStatus(status);
    onGiftStatus(item.slug, status);
    try {
      const res = await fetch(`/api/campaigns/${encodeURIComponent(item.slug)}`, { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ giftStatus: status }) });
      const responseBody = await res.json().catch(() => null) as { error?: string; message?: string } | null;
      if (!res.ok) throw new Error(responseBody?.error || responseBody?.message || "ذخیره وضعیت همراهی ناموفق بود.");
      showDashboardToast({ type: "success", title: "وضعیت هدیه ذخیره شد" });
    } catch (error) {
      setGiftStatus(previousStatus);
      onGiftStatus(item.slug, previousStatus);
      showDashboardToast({
        type: "error",
        title: "ذخیره وضعیت هدیه ناموفق بود",
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setSavingGift(false);
    }
  }

  async function postUpdate() {
    const title = upTitle.trim();
    const body = upBody.trim();
    if (!title || !body || posting) return;
    setPosting(true);
    try {
      const res = await fetch(`/api/hamrahi/${encodeURIComponent(item.slug)}/updates`, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, body }) });
      const d = await res.json();
      if (res.ok && d.update) {
        setUpdates((u) => [d.update, ...u]);
        showDashboardToast({ type: "success", title: "آپدیت همراهی ثبت شد" });
        setUpTitle("");
        setUpBody("");
      } else {
        showDashboardToast({ type: "error", title: "ثبت آپدیت همراهی ناموفق بود" });
      }
    } catch { showDashboardToast({ type: "error", title: "ثبت آپدیت همراهی ناموفق بود", description: "اتصال را بررسی کن و دوباره تلاش کن." }); } finally {
      setPosting(false);
    }
  }

  return (
    <div className="dashboard-panel-enter space-y-5">
      <section className="dashboard-card overflow-hidden p-0">
        <div className="relative h-48 overflow-hidden bg-gradient-to-br from-violet-950 via-violet-800 to-fuchsia-700 sm:h-56">
          {item.image ? <img src={item.image} alt={item.title} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center bg-[radial-gradient(rgba(255,255,255,.18)_0.8px,transparent_1px)] bg-[length:6px_6px] text-white/35"><Rocket className="h-16 w-16" /></div>}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-slate-950/20" />
          <button type="button" onClick={onBack} className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/35 px-3.5 py-2 text-[11px] font-black text-white backdrop-blur transition hover:bg-slate-950/55"><ChevronRight className="h-4 w-4" /> فهرست همراهی‌ها</button>
          <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1.5 text-[10px] font-black text-violet-700 shadow">{reviewStatusFa(item.status)}</span>
          <div className="absolute inset-x-4 bottom-4 text-white sm:inset-x-6 sm:bottom-5">
            <div className="mb-2 flex flex-wrap gap-2"><span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-black backdrop-blur">{item.category}</span><span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-black backdrop-blur">{item.stage}</span><span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-black backdrop-blur">{toFa(item.durationDays)} روز</span></div>
            <h2 className="line-clamp-2 text-xl font-black leading-8 sm:text-2xl">{item.title}</h2>
          </div>
        </div>

        <div className="p-4 sm:p-6">
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
            <div>
              <p className="text-xs font-black text-slate-400">ثبت در {createdFa}</p>
              <p className="mt-2 text-sm font-bold leading-7 text-slate-600">{item.subtitle || item.description}</p>
              <div className="mt-4 rounded-3xl border border-violet-100 bg-gradient-to-l from-violet-50/80 to-white p-4">
                <div className="mb-2 flex items-center justify-between text-[11px] font-black"><span className="text-violet-700">{toFa(item.currentAmount)} از {toFa(item.targetAmount)} تومان</span><span className="rounded-full bg-white px-2 py-1 text-violet-700 ring-1 ring-violet-100">{toFa(pct)}٪</span></div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-violet-100"><div className="h-full rounded-full bg-gradient-to-l from-violet-600 via-fuchsia-500 to-rose-400 transition-all" style={{ width: `${pct}%` }} /></div>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4"><ManageStat icon={Users} label="همراهان" value={toFa(item.supporterCount)} tone="violet" /><ManageStat icon={WalletCards} label="جمع‌آوری‌شده" value={toFa(item.currentAmount)} tone="emerald" /><ManageStat icon={Gift} label="هدیه‌ها" value={toFa(item.rewardCount)} tone="orange" /><ManageStat icon={ImageIcon} label="رسانه‌ها" value={toFa(item.mediaCount)} tone="sky" /></div>
              </div>
            </div>

            <aside className="space-y-3">
              <div className="rounded-3xl border border-emerald-100 bg-emerald-50/60 p-4">
                <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-emerald-600 ring-1 ring-emerald-100"><Gift className="h-5 w-5" /></span><div><p className="text-xs font-black text-emerald-800">هدیه اصلی همراهی</p><p className="mt-1 text-[11px] font-bold leading-5 text-emerald-700/75">{item.gift}</p></div></div>
                <div className="mt-3 grid gap-2">{GIFT_STATUS_OPTIONS.map((opt) => <button key={opt.value} type="button" disabled={savingGift} onClick={() => changeGift(opt.value)} className={cn("rounded-2xl px-3 py-2.5 text-[10px] font-black transition", giftStatus === opt.value ? "bg-emerald-600 text-white shadow-lg shadow-emerald-100" : "bg-white text-slate-500 ring-1 ring-emerald-100 hover:bg-emerald-100/70 hover:text-emerald-700")}>{opt.label}</button>)}</div>
              </div>
              <div className="grid gap-2 sm:grid-cols-3 xl:grid-cols-1">
                {isLive ? <Link href={`/hamrahi/${encodeURIComponent(item.slug)}`} className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-violet-600 px-4 text-[11px] font-black text-white transition hover:-translate-y-0.5"><ArrowLeft className="h-4 w-4" /> مشاهده صفحه عمومی</Link> : null}
                <button type="button" onClick={onEdit} className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 text-[11px] font-black text-violet-700 transition hover:bg-violet-50"><Pencil className="h-4 w-4" /> ویرایش اطلاعات</button>
                <button type="button" onClick={onDelete} className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-rose-100 bg-white px-4 text-[11px] font-black text-rose-500 transition hover:bg-rose-50"><Trash2 className="h-4 w-4" /> حذف همراهی</button>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* ثبتِ آپدیتِ مسیر ساخت (سازنده می‌نویسد، همراهان می‌بینند) */}
      <SectionShell title="آپدیت‌های مسیر ساخت" subtitle="یک گزارش از پیشرفت بنویس تا روی صفحهٔ همراهی به همراهان نشان داده شود." action="" icon={Bell}>
        <div className="space-y-2.5 rounded-2xl border border-violet-100 bg-violet-50/40 p-3.5">
          <input value={upTitle} onChange={(e) => setUpTitle(e.target.value)} placeholder="عنوان آپدیت" className="w-full rounded-xl border border-violet-100 bg-white px-3 py-2.5 text-[12px] font-black text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
          <textarea value={upBody} onChange={(e) => setUpBody(e.target.value)} rows={3} placeholder="متن آپدیت…" className="w-full resize-none rounded-xl border border-violet-100 bg-white px-3 py-2.5 text-[12px] font-bold leading-7 text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100" />
          <button type="button" onClick={postUpdate} disabled={posting || !upTitle.trim() || !upBody.trim()} className="inline-flex items-center gap-1.5 rounded-xl bg-violet-700 px-4 py-2.5 text-[12px] font-black text-white transition hover:bg-violet-800 disabled:opacity-50"><Send className="h-4 w-4" /> {posting ? "در حال ثبت…" : "ثبت آپدیت"}</button>
        </div>
        {updates.length > 0 ? (
          <div className="mt-3 space-y-2.5">
            {updates.map((u) => (
              <div key={u.id} className="rounded-2xl border border-slate-100 bg-white p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-black text-slate-900">{u.title}</p>
                  <span className="shrink-0 text-[10px] font-bold text-slate-400">{u.timeAgo}</span>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-[11px] font-semibold leading-6 text-slate-500">{u.body}</p>
              </div>
            ))}
          </div>
        ) : null}
      </SectionShell>

      <EntityDiscussionManager basePath={`/api/hamrahi/${encodeURIComponent(item.slug)}`} entityLabel="همراهی" />
    </div>
  );
}

function CampaignsDashboardPanel() {
  const [campaigns, setCampaigns] = useState<MyCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDel, setConfirmDel] = useState<MyCampaign | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [selectedCampaign, setSelectedCampaign] = useState<MyCampaign | null>(null);
  const [campaignQuery, setCampaignQuery] = useState("");
  const [campaignStatus, setCampaignStatus] = useState<"all" | "live" | "review">("all");

  // وقتی وضعیتِ هدیه از صفحهٔ مدیریت عوض می‌شود، فهرست و آیتمِ انتخاب‌شده را هم‌گام نگه می‌داریم.
  const handleGiftStatus = (slug: string, status: string) => {
    setCampaigns((cs) => cs.map((c) => (c.slug === slug ? { ...c, giftStatus: status } : c)));
    setSelectedCampaign((s) => (s && s.slug === slug ? { ...s, giftStatus: status } : s));
  };

  useEffect(() => {
    let active = true;
    fetch("/api/me/campaigns", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const nextCampaigns = (d.campaigns ?? []) as MyCampaign[];
        setCampaigns(nextCampaigns);
        const manageSlug = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("manage") : null;
        if (manageSlug) setSelectedCampaign(nextCampaigns.find((campaign) => campaign.slug === manageSlug) ?? null);
        setLoading(false);
      })
      .catch(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const doDelete = () => {
    if (!confirmDel) return;
    const slug = confirmDel.slug;
    const previousCampaigns = campaigns;
    const previousSelectedCampaign = selectedCampaign;
    setConfirmDel(null);
    setRemoving(slug);
    window.setTimeout(async () => {
      setCampaigns((items) => items.filter((item) => item.slug !== slug));
      setSelectedCampaign((item) => (item?.slug === slug ? null : item));
      setRemoving(null);
      try {
        const response = await fetch(`/api/campaigns/${encodeURIComponent(slug)}`, { method: "DELETE", credentials: "include" });
        const data = await response.json().catch(() => ({})) as { error?: string; message?: string };
        if (!response.ok) throw new Error(data.error || data.message || "حذف همراهی ناموفق بود.");
        showDashboardToast({ type: "success", title: "همراهی حذف شد" });
      } catch (deleteError) {
        setCampaigns(previousCampaigns);
        setSelectedCampaign(previousSelectedCampaign);
        showDashboardToast({
          type: "error",
          title: "حذف همراهی ناموفق بود",
          description: deleteError instanceof Error ? deleteError.message : "دوباره تلاش کن.",
        });
      }
    }, 230);
  };

  const collected = campaigns.reduce((s, c) => s + c.currentAmount, 0);
  const supporters = campaigns.reduce((s, c) => s + c.supporterCount, 0);
  const filteredCampaigns = useMemo(() => {
    const query = campaignQuery.trim().toLocaleLowerCase("fa-IR");
    return campaigns.filter((campaign) => {
      const live = campaign.status === "published" || campaign.status === "approved";
      if (campaignStatus === "live" && !live) return false;
      if (campaignStatus === "review" && live) return false;
      if (!query) return true;
      return [campaign.title, campaign.subtitle, campaign.description, campaign.category, campaign.stage, campaign.gift]
        .filter(Boolean)
        .some((value) => String(value).toLocaleLowerCase("fa-IR").includes(query));
    });
  }, [campaignQuery, campaignStatus, campaigns]);
  const { page, setPage, pageCount, pageItems, total } = usePaginated(filteredCampaigns, 9);

  return (
    <div className="dashboard-panel-enter space-y-5">
      {selectedCampaign ? (
        <CampaignManageDetail
          item={selectedCampaign}
          onBack={() => setSelectedCampaign(null)}
          onEdit={() => { window.location.href = `/me?view=hamrahi-submit&edit=${encodeURIComponent(selectedCampaign.slug)}`; }}
          onDelete={() => setConfirmDel(selectedCampaign)}
          onGiftStatus={handleGiftStatus}
        />
      ) : (
        <>
      <TabPageHeader
        eyebrow="مدیریت همراهی‌ها"
        title="همراهی‌های من"
        subtitle="همراهی‌هایی که ثبت کرده‌ای، وضعیت بررسی، پرداخت‌ها، هدیه‌ها و گزارش‌های مسیر ساخت را از اینجا مدیریت کن."
        icon={Rocket}
        primaryAction="ساخت همراهی جدید"
        primaryActionView="hamrahi-submit"
      />
      <DashboardMetricCards
        items={[
          { label: "همراهی‌ها", value: toFa(campaigns.length), detail: "ثبت‌شده توسط تو", icon: Rocket, tone: "violet" },
          { label: "همراهان", value: toFa(supporters), detail: "روی کمپین‌های تو", icon: Heart, tone: "violet" },
          { label: "مبلغ جمع‌آوری‌شده", value: toFa(collected), detail: "تومان تا امروز", icon: WalletCards, tone: "emerald" },
        ]}
      />

      <SectionShell title="فهرست همراهی‌ها" subtitle="برای دیدن جزئیات، مدیریت هدیه‌ها، ثبت گزارش یا ویرایش کامل، یکی از همراهی‌ها را باز کن." icon={LayoutGrid}>
        <div className="mb-5 rounded-3xl border border-violet-100 bg-gradient-to-l from-violet-50/80 to-white p-3 sm:p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative min-w-0 flex-1 lg:max-w-lg">
              <input value={campaignQuery} onChange={(event) => { setCampaignQuery(event.target.value); setPage(1); }} placeholder="جستجو در عنوان، دسته یا هدیه همراهی…" className="h-12 w-full rounded-2xl border border-violet-100 bg-white pl-11 pr-4 text-sm font-bold text-slate-700 outline-none placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-100" />
              <Search className="absolute left-4 top-4 h-4 w-4 text-slate-400" />
            </div>
            <div className="flex flex-wrap gap-2">
              {([
                { value: "all", label: "همه", count: campaigns.length },
                { value: "live", label: "فعال", count: campaigns.filter((campaign) => campaign.status === "published" || campaign.status === "approved").length },
                { value: "review", label: "در حال بررسی", count: campaigns.filter((campaign) => campaign.status !== "published" && campaign.status !== "approved").length },
              ] as const).map((filter) => <button key={filter.value} type="button" onClick={() => { setCampaignStatus(filter.value); setPage(1); }} className={cn("inline-flex h-10 items-center gap-2 rounded-2xl px-3.5 text-[11px] font-black transition", campaignStatus === filter.value ? "bg-violet-700 text-white shadow-lg shadow-violet-100" : "bg-white text-slate-500 ring-1 ring-violet-100 hover:bg-violet-50 hover:text-violet-700")}>{filter.label}<span className={cn("rounded-full px-1.5 py-0.5 text-[9px]", campaignStatus === filter.value ? "bg-white/15" : "bg-slate-50")}>{toFa(filter.count)}</span></button>)}
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-violet-100 pt-3 text-[11px] font-bold text-slate-400"><span>{toFa(filteredCampaigns.length)} نتیجه</span><span>{toFa(supporters)} همراه در مجموع</span></div>
        </div>
        {loading ? (
          <CardGridSkeleton />
        ) : campaigns.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm font-bold text-slate-400">هنوز همراهی‌ای ثبت نکرده‌ای.</p>
        ) : filteredCampaigns.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-violet-200 bg-violet-50/40 p-9 text-center"><Search className="mx-auto h-8 w-8 text-violet-300" /><p className="mt-3 text-sm font-black text-slate-700">همراهی‌ای با این فیلتر پیدا نشد</p><button type="button" onClick={() => { setCampaignQuery(""); setCampaignStatus("all"); }} className="mt-3 text-xs font-black text-violet-700 hover:underline">پاک کردن فیلترها</button></div>
        ) : (
          <>
          <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {pageItems.map((c) => {
              const pct = c.targetAmount > 0 ? Math.min(100, Math.round((c.currentAmount / c.targetAmount) * 100)) : 0;
              return (
                <article key={c.slug} className={cn("group relative flex h-full flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-xl hover:shadow-violet-100/60", removing === c.slug && "scale-95 opacity-0")}>
                  <button type="button" onClick={() => setSelectedCampaign(c)} className="flex flex-1 flex-col text-right">
                    <div className="relative h-36 overflow-hidden bg-gradient-to-br from-violet-100 via-fuchsia-50 to-white">
                      {c.image ? <img src={c.image} alt={c.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" /> : <div className="grid h-full place-items-center bg-[radial-gradient(#ddd6fe_0.8px,transparent_1px)] bg-[length:5px_5px] text-violet-300"><Rocket className="h-10 w-10" /></div>}
                      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/45 to-transparent" />
                      <span className="absolute right-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-black text-violet-700 shadow-sm">{reviewStatusFa(c.status)}</span>
                      <span className="absolute left-3 top-3 rounded-full bg-slate-950/55 px-2.5 py-1 text-[10px] font-black text-white backdrop-blur">{c.stage}</span>
                      <span className="absolute bottom-3 right-3 text-[10px] font-black text-white">{c.category}</span>
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <p className="line-clamp-2 text-sm font-black leading-6 text-slate-900 transition group-hover:text-violet-700">{c.title}</p>
                      <p className="mt-1 line-clamp-2 min-h-12 text-xs font-bold leading-6 text-slate-500">{c.subtitle}</p>
                      <div className="mt-3 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100"><div className="mb-2 flex items-center justify-between text-[10px] font-black"><span className="text-violet-700">{toFa(c.currentAmount)} تومان</span><span className="text-slate-400">{toFa(pct)}٪</span></div><div className="h-1.5 overflow-hidden rounded-full bg-violet-100"><div className="h-full rounded-full bg-gradient-to-l from-violet-600 to-fuchsia-500" style={{ width: `${pct}%` }} /></div></div>
                      <div className="mt-3 flex items-center justify-between text-[10px] font-black text-slate-400"><span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5 text-violet-500" />{toFa(c.supporterCount)} همراه</span><span className="inline-flex items-center gap-1"><Gift className="h-3.5 w-3.5 text-emerald-500" />{c.rewardCount ? `${toFa(c.rewardCount)} هدیه` : c.gift}</span></div>
                    </div>
                  </button>
                  <div className="grid grid-cols-2 gap-px border-t border-slate-100 bg-slate-50 p-2"><button type="button" onClick={() => setSelectedCampaign(c)} className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl text-xs font-black text-violet-700 transition hover:bg-violet-100"><Pencil className="h-3.5 w-3.5" /> مدیریت</button><button type="button" onClick={() => setConfirmDel(c)} className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl text-xs font-black text-rose-600 transition hover:bg-rose-100"><Trash2 className="h-3.5 w-3.5" /> حذف</button></div>
                </article>
              );
            })}
          </div>
          <Paginator page={page} pageCount={pageCount} onChange={setPage} total={total} perPage={9} />
          </>
        )}
      </SectionShell>
        </>
      )}

      {confirmDel ? <ConfirmDeleteModal message={`همراهی «${confirmDel.title}» برای همیشه حذف شود؟`} onConfirm={doDelete} onCancel={() => setConfirmDel(null)} /> : null}
    </div>
  );
}


const SUPPORT_FILTERS = [
  { id: "all", label: "همه", icon: Heart },
  { id: "campaign", label: "همراهی‌ها", icon: Rocket },
  { id: "product", label: "محصول‌ها", icon: Box },
  { id: "need", label: "نیازها", icon: Target },
] as const;
type SupportFilter = (typeof SUPPORT_FILTERS)[number]["id"];

function SupportsDashboardPanel() {
  const { data, loading, removeInteraction } = useMyInteractions();
  const [filter, setFilter] = useState<SupportFilter>("all");

  // فقط حمایت‌های دکمه‌ای (تعاملِ «حمایت می‌کنم» / «همراهی با این ایده»)؛
  // پرداخت‌ها این‌جا نمایش داده نمی‌شوند — آن‌ها در «همراهی‌های من» و «پرداخت‌ها» هستند.
  const campaigns = data.supported.filter((i) => i.entityType === "campaign");
  const products = data.supported.filter((i) => i.entityType === "product");
  const needs = data.supported.filter((i) => i.entityType === "need");

  const counts: Record<SupportFilter, number> = {
    all: data.supported.length,
    campaign: campaigns.length,
    product: products.length,
    need: needs.length,
  };

  const matches = (kind: SupportFilter) => filter === "all" || filter === kind;
  const visCampaigns = matches("campaign") ? campaigns : [];
  const visProducts = matches("product") ? products : [];
  const visNeeds = matches("need") ? needs : [];
  const visibleCount = visCampaigns.length + visProducts.length + visNeeds.length;

  const isEmpty = !loading && data.supported.length === 0;

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="پیگیری حمایت‌ها"
        title="حمایت‌های من"
        subtitle="محصول‌ها، نیازها و همراهی‌هایی که دکمهٔ «حمایت می‌کنم» یا «همراهی با این ایده» را برایشان زده‌ای، این‌جا جمع شده‌اند."
        icon={Heart}
      />
      <DashboardMetricCards
        items={[
          { label: "کل حمایت‌ها", value: toFa(counts.all), detail: "مورد حمایت‌شده", icon: Heart, tone: "rose" },
          { label: "همراهی و ایده", value: toFa(counts.campaign), detail: "حمایت‌شده", icon: Rocket, tone: "violet" },
          { label: "محصول و نیاز", value: toFa(counts.product + counts.need), detail: "حمایت‌شده", icon: Box, tone: "emerald" },
        ]}
      />

      {!loading && !isEmpty ? (
        <div className="dashboard-card flex flex-wrap gap-2 p-2.5 sm:p-3">
          {SUPPORT_FILTERS.map((tab) => {
            const active = filter === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-2xl px-3.5 py-2 text-[12px] font-black transition",
                  active
                    ? "bg-gradient-to-l from-violet-700 to-violet-600 text-white shadow-[0_10px_22px_rgba(124,58,237,0.18)]"
                    : "bg-slate-50 text-slate-500 hover:bg-violet-50 hover:text-violet-700",
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
                <span className={cn("rounded-full px-1.5 py-0.5 text-[10px]", active ? "bg-white/20 text-white" : "bg-white text-violet-700 ring-1 ring-violet-100")}>
                  {toFa(counts[tab.id])}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {loading ? (
        <SectionShell title="حمایت‌شده‌ها" subtitle="در حال آماده‌سازی فهرست حمایت‌هایت…" action="" icon={Heart}>
          <InteractionGrid loading items={[]} empty="" />
        </SectionShell>
      ) : isEmpty ? (
        <SectionShell title="حمایت‌شده‌ها" subtitle="آیتم‌هایی که دکمهٔ حمایت را برایشان زده‌ای." action="" icon={Heart}>
          <InteractionGrid items={[]} onDelete={(item) => removeInteraction("support", item)} empty="هنوز از چیزی حمایت نکرده‌ای. روی محصول، نیاز یا همراهی دکمهٔ «حمایت می‌کنم» را بزن." />
        </SectionShell>
      ) : visibleCount === 0 ? (
        <SectionShell title="در این دسته موردی نیست" subtitle="یک دستهٔ دیگر را انتخاب کن یا «همه» را بزن." action="" icon={Heart}>
          <InteractionGrid items={[]} empty="در این دسته هنوز حمایتی ثبت نشده است." />
        </SectionShell>
      ) : (
        <>
          {visCampaigns.length > 0 ? (
            <SectionShell title="همراهی‌های حمایت‌شده" subtitle="همراهی‌ها و ایده‌هایی که دکمهٔ همراهی را برایشان زده‌ای." action="" icon={Rocket}>
              <InteractionGrid items={visCampaigns} onDelete={(item) => removeInteraction("support", item)} empty="" />
            </SectionShell>
          ) : null}
          {visProducts.length > 0 ? (
            <SectionShell title="محصولات حمایت‌شده" subtitle="محصول‌هایی که از آن‌ها حمایت کرده‌ای." action="" icon={Box}>
              <InteractionGrid items={visProducts} onDelete={(item) => removeInteraction("support", item)} empty="" />
            </SectionShell>
          ) : null}
          {visNeeds.length > 0 ? (
            <SectionShell title="نیازهای حمایت‌شده" subtitle="نیازهایی که از آن‌ها حمایت کرده‌ای." action="" icon={Target}>
              <InteractionGrid items={visNeeds} onDelete={(item) => removeInteraction("support", item)} empty="" />
            </SectionShell>
          ) : null}
        </>
      )}
    </div>
  );
}


type TrackedCampaignPayment = { orderCode: string; title: string; amount: number; status: string; success: boolean; createdAt: string };
type TrackedCampaignUpdate = { id: string; title: string; body: string; createdAt: string };
type TrackedRoadmapStage = { id: string; title: string; description: string; status: "done" | "active" | "planned" };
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
  giftStatus: string;
  discussionsCount: number;
  myContribution: number;
  myPayments: TrackedCampaignPayment[];
  supported: boolean;
  following: boolean;
  roadmap: TrackedRoadmapStage[];
  updates: TrackedCampaignUpdate[];
};

// وضعیتِ نمایشیِ تحویلِ هدیه: ترکیبِ وضعیتِ تعیین‌شدهٔ سازنده و رسیدنِ همراهی به هدف.
function giftDeliveryDisplay(giftStatus: string, reached: boolean): { label: string; cls: string; done: boolean } {
  if (giftStatus === "delivered") return { label: "تحویل‌شده", cls: "bg-emerald-50 text-emerald-600", done: true };
  if (giftStatus === "delivering") return { label: "در حال ارسال", cls: "bg-sky-50 text-sky-600", done: false };
  if (reached) return { label: "آمادهٔ فعال‌سازی", cls: "bg-emerald-50 text-emerald-600", done: true };
  return { label: "پس از رسیدن به هدف", cls: "bg-amber-50 text-amber-600", done: false };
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

// کارتِ پیگیریِ یک همراهی: مرحله + پیشرفت + هدیه و کدِ هدیه + وضعیت تحویل + مسیر ساخت + آپدیت‌های سازنده.
function CampaignTrackingCard({ c }: { c: TrackedCampaign }) {
  const [showUpdates, setShowUpdates] = useState(false);
  const visibleUpdates = showUpdates ? c.updates : c.updates.slice(0, 2);
  const paidPayments = c.myPayments.filter((p) => p.success);
  const reached = c.progress >= 100;

  return (
    <article className="dashboard-card overflow-hidden">
      {/* هدر: تصویر/آیکن + عنوان + مرحله + روزهای باقی‌مانده */}
      <div className="flex items-start gap-3 border-b border-violet-50 bg-gradient-to-l from-violet-50/60 to-white p-4 sm:p-5">
        <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-violet-100 text-violet-700 ring-1 ring-violet-100">
          {c.image ? <img src={c.image} alt="" className="h-full w-full object-cover" /> : <Rocket className="h-7 w-7" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={c.href} className="line-clamp-1 text-base font-black text-slate-900 transition hover:text-violet-700 sm:text-lg">{c.title}</Link>
            <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-black", reached ? "bg-emerald-50 text-emerald-600" : "bg-violet-50 text-violet-700")}>{reached ? "به هدف رسید" : c.stage}</span>
          </div>
          <p className="mt-0.5 line-clamp-1 text-[11px] font-bold text-slate-400">{c.maker} · {c.makerRole}</p>
          {c.summary ? <p className="mt-1.5 line-clamp-1 text-[11px] font-semibold text-slate-500">{c.summary}</p> : null}
        </div>
        {c.daysLeft != null ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-[10.5px] font-black text-amber-600 ring-1 ring-amber-100"><Clock className="h-3.5 w-3.5" />{toFa(c.daysLeft)} روز</span>
        ) : null}
      </div>

      <div className="space-y-3 p-4 sm:p-5">
        {/* پیشرفتِ همراهی: تا کجا پیش رفته */}
        <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5">
          <div className="mb-2 flex items-center justify-between text-[11px] font-black">
            <span className="text-violet-700">{toFa(c.collected)} از {toFa(c.goal)} تومان</span>
            <span className={cn(reached ? "text-emerald-600" : "text-slate-500")}>{toFa(c.progress)}٪</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-violet-100">
            <div className={cn("h-full rounded-full transition-[width] duration-700", reached ? "bg-gradient-to-l from-emerald-500 to-emerald-400" : "bg-gradient-to-l from-violet-600 to-fuchsia-500")} style={{ width: `${Math.max(3, c.progress)}%` }} />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[10.5px] font-black text-slate-500">
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-1 ring-1 ring-slate-100"><Users className="h-3 w-3" />{toFa(c.supporters)} همراه</span>
            {c.deliveryDate ? <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-1 ring-1 ring-slate-100"><CalendarCheck className="h-3 w-3" />تحویل {faDate(c.deliveryDate)}</span> : null}
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-1 ring-1 ring-slate-100"><MessageCircle className="h-3 w-3" />{toFa(c.discussionsCount)} گفت‌وگو</span>
          </div>
        </div>

        {/* هدیه و امتیاز ویژهٔ تو: پلن، کد هدیه و وضعیت تحویل */}
        {paidPayments.length > 0 ? (
          <div className="rounded-2xl border border-emerald-100 bg-gradient-to-l from-emerald-50/70 to-white p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-black text-emerald-700"><Gift className="h-4 w-4" />هدیه و امتیاز ویژهٔ تو</span>
              <span className="text-[12px] font-black text-emerald-700">{toFa(c.myContribution)} تومان همراهی</span>
            </div>
            <div className="mt-2.5 space-y-2.5">
              {paidPayments.map((p) => (
                <div key={p.orderCode} className="rounded-xl border border-emerald-100/80 bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="line-clamp-1 text-[12px] font-black text-slate-800">{p.title}</p>
                    {(() => {
                      const gd = giftDeliveryDisplay(c.giftStatus, reached);
                      return (
                        <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black", gd.cls)}>
                          {gd.done ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                          {gd.label}
                        </span>
                      );
                    })()}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <GiftCodeChip code={p.orderCode} />
                    <span className="text-[10.5px] font-black text-slate-400">{toFa(p.amount)} تومان</span>
                    <Link href={`/payment/receipt?order=${encodeURIComponent(p.orderCode)}`} className="mr-auto inline-flex items-center gap-1 text-[10.5px] font-black text-violet-700 transition hover:text-violet-900">
                      <ReceiptText className="h-3.5 w-3.5" /> رسید
                    </Link>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[10px] font-bold leading-5 text-slate-400">هدیه‌های همراهی پس از رسیدن همراهی به حداقل هدف فعال می‌شوند؛ کد هدیه را برای دریافت نگه دار.</p>
          </div>
        ) : c.supported || c.following ? (
          <div className="rounded-2xl border border-violet-100 bg-violet-50/50 p-3 text-[11px] font-bold text-slate-500">
            {c.supported ? "این همراهی را حمایت کرده‌ای" : "این همراهی را دنبال می‌کنی"}؛ هنوز همراهیِ پولی (با هدیه) روی آن نداشته‌ای.
          </div>
        ) : null}

        {/* مسیر ساخت (roadmap) — تا کجا پیش رفت */}
        {c.roadmap.length > 0 ? (
          <div className="rounded-2xl border border-slate-100 bg-white p-3.5">
            <div className="mb-3 flex items-center gap-2 text-[12px] font-black text-slate-800"><Compass className="h-4 w-4 text-violet-600" />مسیر ساخت همراهی</div>
            <ol className="space-y-2.5">
              {c.roadmap.map((s) => (
                <li key={s.id} className="flex items-start gap-2.5">
                  <span className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full", s.status === "done" ? "bg-emerald-500 text-white" : s.status === "active" ? "bg-violet-600 text-white" : "bg-slate-200 text-slate-500")}>
                    {s.status === "done" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
                  </span>
                  <div className="min-w-0">
                    <p className={cn("flex flex-wrap items-center gap-1.5 text-[12px] font-black", s.status === "planned" ? "text-slate-400" : "text-slate-800")}>
                      {s.title}
                      {s.status === "active" ? <span className="rounded-full bg-violet-50 px-1.5 py-0.5 text-[9px] font-black text-violet-700">در حال انجام</span> : null}
                    </p>
                    {s.description ? <p className="mt-0.5 text-[11px] font-semibold leading-5 text-slate-500">{s.description}</p> : null}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        ) : null}

        {/* پیام‌ها و آپدیت‌های سازنده */}
        <div>
          <div className="mb-2 flex items-center gap-2 text-[12px] font-black text-slate-800">
            <Bell className="h-4 w-4 text-violet-600" />
            پیام‌ها و آپدیت‌های سازنده
          </div>
          {c.updates.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-3 py-3 text-center text-[11px] font-bold text-slate-400">سازنده هنوز آپدیتی منتشر نکرده است.</p>
          ) : (
            <div className="space-y-2.5">
              {visibleUpdates.map((u) => (
                <div key={u.id} className="relative rounded-2xl border border-slate-100 bg-white p-3 pr-4 shadow-sm">
                  <span className="absolute right-0 top-3 h-[calc(100%-1.5rem)] w-1 rounded-full bg-violet-400" />
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-[12px] font-black text-slate-900">{u.title}</p>
                    <span className="shrink-0 text-[10px] font-bold text-slate-400">{faDate(u.createdAt)}</span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-[11px] font-semibold leading-6 text-slate-500">{u.body}</p>
                </div>
              ))}
              {c.updates.length > 2 ? (
                <button
                  type="button"
                  onClick={() => setShowUpdates((v) => !v)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-violet-50 py-2 text-[11px] font-black text-violet-700 transition hover:bg-violet-100"
                >
                  {showUpdates ? "نمایش کمتر" : `همهٔ آپدیت‌ها (${toFa(c.updates.length)})`}
                  <ChevronDown className={cn("h-4 w-4 transition", showUpdates && "rotate-180")} />
                </button>
              ) : null}
            </div>
          )}
        </div>

        {/* اکشن‌ها */}
        <div className="flex flex-wrap gap-2 pt-1">
          <Link href={c.href} className="group inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-l from-violet-700 to-violet-600 px-4 py-2.5 text-[12px] font-black text-white shadow-[0_10px_24px_rgba(124,58,237,0.18)] transition hover:-translate-y-0.5 hover:shadow-[0_14px_30px_rgba(124,58,237,0.26)]">
            مشاهده همراهی
            <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" />
          </Link>
          <Link href={`${c.href}#discussions`} className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-violet-100 bg-white px-4 py-2.5 text-[12px] font-black text-violet-700 transition hover:-translate-y-0.5 hover:bg-violet-50">
            <MessageCircle className="h-4 w-4" />
            گفت‌وگوها
          </Link>
        </div>
      </div>
    </article>
  );
}

function CampaignTrackingDashboardPanel() {
  const [campaigns, setCampaigns] = useState<TrackedCampaign[] | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/me/campaign-tracking", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { if (active) setCampaigns(Array.isArray(d.campaigns) ? (d.campaigns as TrackedCampaign[]) : []); })
      .catch(() => active && setCampaigns([]));
    return () => { active = false; };
  }, []);

  const loading = campaigns === null;
  const list = campaigns ?? [];
  const totalContribution = list.reduce((sum, c) => sum + c.myContribution, 0);
  const totalUpdates = list.reduce((sum, c) => sum + c.updates.length, 0);

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="همراهی و هدیه"
        title="همراهی‌های من"
        subtitle="هر همراهی که از آن حمایت کرده‌ای یا برایش پول داده‌ای؛ هدیه و کد هدیه‌ات، وضعیت تحویل، پیشرفتِ کار و مسیر ساخت، و آخرین پیام‌های سازنده، همگی این‌جا."
        icon={Gift}
      />
      <DashboardMetricCards
        items={[
          { label: "همراهیِ پیگیری‌شده", value: toFa(list.length), detail: "همراهی", icon: Rocket, tone: "violet" },
          { label: "مجموع همراهی", value: toFa(totalContribution), detail: "تومان پرداخت‌شده", icon: WalletCards, tone: "emerald" },
          { label: "آپدیتِ سازنده", value: toFa(totalUpdates), detail: "پیام و گزارش", icon: Bell, tone: "sky" },
        ]}
      />

      {loading ? (
        <SectionShell title="همراهی‌ها" subtitle="در حال بارگذاری پیگیریِ همراهی‌ها…" action="" icon={Rocket}>
          <div className="space-y-3">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-40 animate-pulse rounded-2xl bg-slate-100" />
            ))}
          </div>
        </SectionShell>
      ) : list.length === 0 ? (
        <SectionShell title="همراهی‌ها" subtitle="همراهی‌هایی که حمایت یا دنبال کرده‌ای." action="" icon={Rocket}>
          <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm font-bold text-slate-400">
            هنوز در هیچ همراهی‌ای شرکت نکرده‌ای. از صفحهٔ «همراهی» یک همراهی را انتخاب و هدیه‌ات را دریافت کن تا پیگیری‌اش این‌جا بیاید.
          </p>
        </SectionShell>
      ) : (
        <div className="space-y-4">
          {list.map((c) => (
            <CampaignTrackingCard key={c.slug} c={c} />
          ))}
        </div>
      )}
    </div>
  );
}


type SupportTicketMessage = {
  from: "user" | "support";
  text: string;
  time: string;
};

type SupportTicket = {
  id: number;
  title: string;
  status: string;
  tone: Tone;
  time: string;
  category: string;
  messages: SupportTicketMessage[];
};

const supportTickets: SupportTicket[] = [
  {
    id: 1,
    title: "مشکل در آپلود تصویر محصول",
    status: "در حال بررسی",
    tone: "orange",
    time: "۲ ساعت پیش",
    category: "محصولات",
    messages: [
      { from: "user", text: "سلام، هنگام آپلود تصویر محصول خطا می‌گیرم و تصویر در گالری ذخیره نمی‌شود.", time: "۲ ساعت پیش" },
      { from: "support", text: "سلام محمد جان، لطفاً حجم تصویر و فرمت فایل را بررسی کن. اگر زیر ۲ مگابایت است، همین‌جا تصویر را دوباره ارسال کن تا بررسی کنیم.", time: "۱ ساعت پیش" },
    ],
  },
  {
    id: 2,
    title: "درخواست تغییر زمان همراهی",
    status: "پاسخ داده شد",
    tone: "emerald",
    time: "دیروز",
    category: "همراهی‌ها",
    messages: [
      { from: "user", text: "می‌خواهم زمان انتشار گزارش ساخت از شنبه به یکشنبه تغییر کند.", time: "دیروز" },
      { from: "support", text: "زمان پیشنهادی ثبت شد و قبل از انتشار نهایی دوباره به شما اطلاع می‌دهیم.", time: "دیروز" },
    ],
  },
  {
    id: 3,
    title: "سؤال درباره دریافت پاداش",
    status: "باز",
    tone: "violet",
    time: "۳ روز پیش",
    category: "پاداش‌ها",
    messages: [
      { from: "user", text: "پاداش کمپینی که حمایت کرده بودم هنوز فعال نشده است.", time: "۳ روز پیش" },
    ],
  },
];

const supportFaqItems = [
  { q: "چطور وارد حسابم شوم؟", a: "شماره موبایلت را وارد کن؛ کدِ تأیید (OTP) همان‌جا روی صفحه نشان داده می‌شود (نسخهٔ آزمایشی است و پیامکِ واقعی ارسال نمی‌شود) و همان را وارد کن." },
  { q: "پرداخت‌ها واقعی‌اند؟", a: "نه. درگاهِ پرداخت آزمایشی است و هیچ پولِ واقعی جابه‌جا نمی‌شود؛ ولی رسید، تراکنش و گزارش‌ها واقعی ثبت می‌شوند و در «پرداخت‌ها» می‌بینی‌شان." },
  { q: "چطور محصول، نیاز یا کمپین ثبت کنم؟", a: "از داشبورد، «دسترسی سریع» یا منوی «ساخت و مدیریت» فرمِ ثبت را باز کن. نشانیِ صفحه (لینک) را هم می‌توانی خودت تعیین کنی؛ نامِ فارسی هم پشتیبانی می‌شود." },
  { q: "محصولم را کجا مدیریت کنم؟", a: "در «محصولات من» روی کارت بزن تا صفحهٔ مدیریت باز شود؛ آنجا می‌توانی تصویر/ویدیو را عوض کنی، اطلاعات را کامل کنی و به پیام‌های کاربران پاسخ بدهی یا حذفشان کنی." },
  { q: "چرا ثبتِ تازه‌ام هنوز عمومی نشده؟", a: "هر محصول/نیاز/کمپینِ تازه اول «در انتظار بررسی» است؛ بعد از تأیید در صفحاتِ عمومی نمایش داده می‌شود. وضعیت را روی کارتِ همان بخش می‌بینی." },
  { q: "پاداش‌ها و دعوتِ دوستان چطور کار می‌کند؟", a: "با «دعوت دوستان» و کدِ اختصاصی‌ات اعتبار می‌گیری؛ پاداش‌های همراهی هم بعد از موفقیتِ کمپین در «پاداش‌ها» فعال می‌شوند." },
  { q: "آواتار و نام کاربری‌ام را چطور تنظیم کنم؟", a: "از «حساب من» می‌توانی عکس آپلود و قابش را تنظیم کنی، آواتارِ آماده انتخاب کنی یا مخففِ نامت را رویش بگذاری. نام کاربری باید یکتا باشد." },
  { q: "تیکتِ بسته‌شده را چطور دوباره باز کنم؟", a: "کافی است داخلِ همان تیکت یک پیامِ جدید بفرستی؛ تیکت خودکار دوباره «باز» می‌شود و به فهرستِ بازها برمی‌گردد." },
];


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

function SupportDashboardPanel() {
  const [supportMode, setSupportMode] = useState<"overview" | "create" | "detail">("overview");
  const [tickets, setTickets] = useState<MyTicket[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [thread, setThread] = useState<SupportThreadMsg[]>([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);
  const [reopenNote, setReopenNote] = useState(false);
  const [ticketFilter, setTicketFilter] = useState<"all" | "open" | "closed">("all");
  const [ticketSearch, setTicketSearch] = useState("");
  const [query, setQuery] = useState("");
  const [ticketCategory, setTicketCategory] = useState("products");
  const [ticketPriority, setTicketPriority] = useState("normal");
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketMessage, setTicketMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const threadScrollRef = useRef<HTMLDivElement>(null);

  // با هر پیامِ تازه، گفت‌وگو را تا پایین اسکرول کن تا آخرین پیام دیده شود.
  useEffect(() => {
    const el = threadScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [thread, threadLoading]);

  const loadTickets = () => {
    fetch("/api/me/support", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setTickets(d.tickets ?? []))
      .catch(() => {});
  };
  useEffect(() => {
    loadTickets();
  }, []);

  const answeredCount = tickets.filter((t) => t.status === "answered").length;
  const closedCount = tickets.filter((t) => t.status === "closed").length;
  const openCount = tickets.filter((t) => t.status !== "closed").length;
  const selectedTicket = tickets.find((t) => t.id === selectedTicketId) ?? null;

  const closeTicket = async (id: string) => {
    const previousTickets = tickets;
    setTickets((cur) => cur.map((t) => (t.id === id ? { ...t, status: "closed", statusLabel: "بسته شد" } : t)));
    try {
      const res = await fetch("/api/me/support", { method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ id, status: "closed" }) });
      if (!res.ok) throw new Error("close failed");
      showDashboardToast({ type: "success", title: "تیکت بسته شد" });
    } catch {
      setTickets(previousTickets);
      showDashboardToast({ type: "error", title: "بستن تیکت ناموفق بود" });
    }
  };
  const filteredFaq = supportFaqItems.filter((item) => `${item.q} ${item.a}`.includes(query.trim()));

  function openTicket(ticketId: string) {
    setSelectedTicketId(ticketId);
    setSupportMode("detail");
    setThread([]);
    setReplyText("");
    setReopenNote(false);
    setThreadLoading(true);
    fetch(`/api/me/support/${ticketId}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setThread(d.messages ?? []))
      .catch(() => {})
      .finally(() => setThreadLoading(false));
  }

  const sendMessage = async () => {
    const text = replyText.trim();
    if (!text || !selectedTicketId || sendingMsg) return;
    setSendingMsg(true);
    try {
      const res = await fetch(`/api/me/support/${selectedTicketId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ body: text }),
      });
      const data = await res.json();
      if (res.ok && data.message) {
        setThread((cur) => [...cur, data.message]);
        setReplyText("");
        if (data.reopened) {
          setReopenNote(true);
          setTickets((cur) => cur.map((t) => (t.id === selectedTicketId ? { ...t, status: "open", statusLabel: "در انتظار پاسخ" } : t)));
        }
        showDashboardToast({ type: "success", title: data.reopened ? "تیکت دوباره باز شد" : "پیام ارسال شد" });
        loadTickets();
      } else {
        showDashboardToast({ type: "error", title: "ارسال پیام ناموفق بود" });
      }
    } catch {
      showDashboardToast({ type: "error", title: "ارسال پیام ناموفق بود", description: "اتصال را بررسی کن و دوباره تلاش کن." });
    } finally {
      setSendingMsg(false);
    }
  };

  const submitTicket = async () => {
    if (!ticketSubject.trim() || !ticketMessage.trim() || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/me/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ subject: ticketSubject.trim(), message: ticketMessage.trim(), category: TICKET_CATEGORY_LABEL[ticketCategory] ?? ticketCategory }),
      });
      if (res.status === 401) {
        window.location.href = "/auth";
        return;
      }
      if (res.ok) {
        setTicketSubject("");
        setTicketMessage("");
        showDashboardToast({ type: "success", title: "تیکت ثبت شد" });
        loadTickets();
        setSupportMode("overview");
      } else {
        showDashboardToast({ type: "error", title: "ثبت تیکت ناموفق بود" });
      }
    } catch {
      showDashboardToast({ type: "error", title: "ثبت تیکت ناموفق بود", description: "اتصال را بررسی کن و دوباره تلاش کن." });
    } finally {
      setSubmitting(false);
    }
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
  const ticketPager = usePaginated(filteredTickets, 6);

  if (supportMode === "create") {
    return (
      <div className="dashboard-panel-enter space-y-5">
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
                  className="mb-3 inline-flex items-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-50"
                >
                  <ArrowLeft className="h-4 w-4 rotate-180" />
                  بازگشت به پشتیبانی
                </button>
                <h1 className="text-2xl font-black leading-tight text-slate-950 sm:text-3xl">ثبت تیکت پشتیبانی</h1>
                <p className="mt-2 max-w-3xl text-sm font-bold leading-7 text-slate-500">
                  موضوع و توضیح دقیق را بنویس تا تیم پشتیبانی سریع‌تر مسئله را بررسی کند.
                </p>
              </div>
            </div>

            <div className="rounded-[24px] border border-emerald-100 bg-emerald-50 px-4 py-3 text-center text-xs font-black text-emerald-700">
              میانگین پاسخ‌گویی: ۲ ساعت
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
                <h2 className="text-lg font-black text-slate-950">فرم کوتاه ثبت تیکت</h2>
                <p className="mt-1 text-xs font-bold text-slate-500">همین چند فیلد برای شروع بررسی کافی است.</p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="block text-right md:col-span-2">
                <span className="mb-2 block text-xs font-black text-slate-700">موضوع تیکت</span>
                <input
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="مثلاً: مشکل در دریافت پاداش همراهی"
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
                  { label: "معمولی", value: "normal", hint: "برای سوال‌ها و درخواست‌های عادی", tone: "sky" },
                  { label: "مهم", value: "important", hint: "روی محصول، پرداخت یا انتشار اثر دارد", tone: "orange" },
                  { label: "فوری", value: "urgent", hint: "مانع انجام کار اصلی شده است", tone: "rose" },
                ]}
              />

              <label className="block text-right md:col-span-2">
                <span className="mb-2 block text-xs font-black text-slate-700">توضیحات</span>
                <textarea
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  placeholder="مشکل را کوتاه و دقیق توضیح بده. اگر شماره پیگیری، لینک محصول یا نام کمپین داری اینجا بنویس."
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
                className="min-h-[50px] flex-1 rounded-[20px] border border-violet-100 bg-white text-sm font-black text-slate-600 transition hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-700"
              >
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
                  className="mb-3 inline-flex items-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-50"
                >
                  <ArrowLeft className="h-4 w-4 rotate-180" />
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
                <p className="mt-0.5 text-xs font-bold text-slate-500">پیام‌هایت و پاسخِ پشتیبانی، همگی این‌جا.</p>
              </div>
            </div>

            {/* ناحیهٔ پیام‌ها فضای باقی‌مانده را پر می‌کند و در صورتِ زیادشدنِ پیام‌ها
                اسکرول می‌خورد؛ کادرِ ارسال همیشه پایینِ کارت می‌ماند (نمی‌چسبد به پیام). */}
            <div ref={threadScrollRef} dir="rtl" className="ravaj-scroll flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overflow-x-hidden px-2 py-3 text-right sm:px-4">
              {threadLoading ? (
                <p className="py-8 text-center text-sm font-bold text-slate-400">در حال بارگذاری گفت‌وگو…</p>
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
                <p className="mb-2 rounded-2xl bg-emerald-50 px-3 py-2 text-center text-[11px] font-black text-emerald-700">تیکت دوباره باز شد و به فهرستِ بازها برگشت ✓</p>
              ) : isClosed ? (
                <p className="mb-2 rounded-2xl bg-slate-50 px-3 py-2 text-center text-[11px] font-black text-slate-500">این تیکت بسته شده — با ارسالِ پیام دوباره باز می‌شود.</p>
              ) : null}
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <textarea
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  rows={2}
                  placeholder="پیامت را بنویس…"
                  dir="rtl" className="min-h-[56px] w-full resize-none rounded-[22px] border border-violet-100 bg-white px-4 py-3 text-right text-sm font-bold leading-7 text-slate-700 outline-none transition placeholder:text-right placeholder:text-slate-300 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
                />
                <button
                  type="button"
                  onClick={sendMessage}
                  disabled={sendingMsg || !replyText.trim()}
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
                سوالت را بپرس، وضعیت تیکت‌ها را پیگیری کن و راهنماهای سریع برای محصولات، همراهی‌ها و پرداخت‌ها را ببین.
              </p>
            </div>
          </div>

          <div className="grid w-full max-w-[260px] grid-cols-3 gap-2 rounded-[24px] border border-violet-100 bg-violet-50/60 p-2 text-center xl:w-auto">
            <div className="rounded-[18px] bg-white px-3 py-2.5">
              <p className="text-base font-black text-slate-950">{toFa(tickets.length)}</p>
              <p className="text-[10px] font-bold text-slate-500">تیکت</p>
            </div>
            <div className="rounded-[18px] bg-white px-3 py-2.5">
              <p className="text-base font-black text-violet-700">{toFa(openCount)}</p>
              <p className="text-[10px] font-bold text-slate-500">در جریان</p>
            </div>
            <div className="rounded-[18px] bg-white px-3 py-2.5">
              <p className="text-base font-black text-slate-500">{toFa(closedCount)}</p>
              <p className="text-[10px] font-bold text-slate-500">بسته‌شده</p>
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
            <span className="mt-1 text-xs font-bold leading-5 text-slate-500">فرم کوتاه پشتیبانی، سریع و داخل همین صفحه</span>
          </span>

          <span className="relative ml-4 hidden items-center text-violet-700 sm:flex">
            <ArrowLeft className="h-5 w-5 transition group-hover:-translate-x-1" />
          </span>
        </button>
      </div>

      <section className="dashboard-card p-4 sm:p-5 lg:p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 text-right">
            <span className="grid h-12 w-12 place-items-center rounded-[20px] bg-violet-50 text-violet-700"><Ticket className="h-6 w-6" /></span>
            <div>
              <h2 className="text-xl font-black text-slate-950">تیکت‌های من</h2>
              <p className="mt-0.5 text-xs font-bold text-slate-500">همهٔ تیکت‌هایت این‌جاست؛ روی هرکدام بزن تا گفت‌وگو باز شود.</p>
            </div>
          </div>
          <div className="flex h-11 items-center gap-2 rounded-2xl border border-violet-100 bg-white px-3 sm:w-64">
            <Search className="h-4 w-4 shrink-0 text-violet-600" />
            <input value={ticketSearch} onChange={(e) => setTicketSearch(e.target.value)} placeholder="جستجو در تیکت‌ها…" className="h-full min-w-0 flex-1 bg-transparent text-xs font-bold text-slate-700 outline-none placeholder:text-slate-300" />
          </div>
        </div>

        <div className="mb-4 grid grid-cols-3 gap-1.5 rounded-2xl bg-violet-50/70 p-1">
          {([["all", "همه", tickets.length], ["open", "در جریان", openCount], ["closed", "بسته‌شده", closedCount]] as const).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTicketFilter(key)}
              className={cn("flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-black transition", ticketFilter === key ? "bg-white text-violet-700 shadow-sm" : "text-slate-500 hover:text-violet-700")}
            >
              {label}
              <span className={cn("rounded-full px-1.5 text-[10px]", ticketFilter === key ? "bg-violet-100 text-violet-700" : "bg-white/70 text-slate-400")}>{toFa(count)}</span>
            </button>
          ))}
        </div>

        {tickets.length === 0 ? (
          <p className="rounded-[22px] border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-sm font-bold text-slate-400">هنوز تیکتی ثبت نکرده‌ای. با دکمهٔ «ثبت تیکت جدید» شروع کن.</p>
        ) : filteredTickets.length === 0 ? (
          <p className="rounded-[22px] border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-sm font-bold text-slate-400">تیکتی با این فیلتر پیدا نشد.</p>
        ) : (
          <>
            <div className="space-y-2.5">
              {ticketPager.pageItems.map((ticket) => {
                const closed = ticket.status === "closed";
                const answered = ticket.status === "answered";
                const tone = closed ? "bg-slate-100 text-slate-500" : answered ? "bg-emerald-50 text-emerald-600" : "bg-violet-50 text-violet-700";
                return (
                  <button
                    key={ticket.id}
                    type="button"
                    onClick={() => openTicket(ticket.id)}
                    className="group flex w-full items-center gap-3 rounded-[22px] border border-violet-100 bg-white p-3.5 text-right transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_12px_28px_rgba(76,29,149,0.06)]"
                  >
                    <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl", tone)}><Ticket className="h-5 w-5" /></span>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-black text-slate-950">{ticket.subject}</h3>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] font-black">
                        <span className={cn("rounded-full px-2 py-0.5", tone)}>{ticket.statusLabel}</span>
                        {ticket.category ? <span className="rounded-full bg-slate-50 px-2 py-0.5 text-slate-500">{ticket.category}</span> : null}
                        <span className="inline-flex items-center gap-1 text-slate-400"><MessageCircle className="h-3 w-3" /> {toFa(ticket.messageCount)}</span>
                        <span className="text-slate-400">· {faDate(ticket.lastActivityAt)}</span>
                      </div>
                    </div>
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-violet-700 shadow-sm ring-1 ring-violet-100 transition group-hover:-translate-x-0.5"><ArrowLeft className="h-4 w-4" /></span>
                  </button>
                );
              })}
            </div>
            <Paginator page={ticketPager.page} pageCount={ticketPager.pageCount} onChange={ticketPager.setPage} total={ticketPager.total} perPage={6} />
          </>
        )}
      </section>

      <section className="dashboard-card p-4 sm:p-5 lg:p-6">
        <div className="mb-4 flex items-center gap-3 text-right">
          <span className="grid h-12 w-12 place-items-center rounded-[20px] bg-amber-50 text-amber-600"><Search className="h-6 w-6" /></span>
          <div>
            <h2 className="text-xl font-black text-slate-950">راهنمای سریع</h2>
            <p className="mt-0.5 text-xs font-bold text-slate-500">جوابِ پرسش‌های پرتکرار، پیش از ثبتِ تیکت.</p>
          </div>
        </div>

        <div className="relative mb-4 flex h-12 items-center gap-3 rounded-2xl border border-violet-100 bg-white px-4">
          <Search className="h-5 w-5 shrink-0 text-violet-600" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="h-full min-w-0 flex-1 bg-transparent text-sm font-bold text-slate-700 outline-none placeholder:text-slate-300"
            placeholder="جستجو در راهنما…"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {(query.trim() ? filteredFaq : supportFaqItems).map((item) => (
            <div key={item.q} className="rounded-2xl border border-violet-100 bg-white p-4 text-right transition hover:bg-violet-50/35">
              <h3 className="text-sm font-black text-slate-950">{item.q}</h3>
              <p className="mt-2 text-xs font-bold leading-6 text-slate-500">{item.a}</p>
            </div>
          ))}
          {query.trim() && filteredFaq.length === 0 ? (
            <p className="rounded-2xl bg-slate-50 px-4 py-5 text-center text-xs font-bold text-slate-400 sm:col-span-2">چیزی پیدا نشد — مستقیم تیکت بزن تا بررسی کنیم.</p>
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
  const anchor = entityType === "product" ? "#product-tabs" : "#discussions";
  return `${base}?discussion=${encodeURIComponent(discussionId)}${anchor}`;
}

function DiscussionRow({ d }: { d: MyDiscussion }) {
  const hasNew = (d.unreadReplies ?? 0) > 0;
  return (
    <Link
      href={discussionHref(d.entityType, d.entitySlug, d.id)}
      className={cn(
        "group relative flex items-start gap-3 rounded-2xl border bg-white p-4 text-right shadow-sm transition hover:-translate-y-0.5 hover:shadow-md",
        hasNew ? "border-rose-200 ring-1 ring-rose-100 hover:border-rose-300" : "border-slate-100 hover:border-violet-200",
      )}
    >
      {hasNew ? <span className="absolute right-3 top-3 h-2.5 w-2.5 animate-pulse rounded-full bg-rose-500 ring-2 ring-white" /> : null}
      <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-600"><MessageCircle className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-black text-violet-600">{d.tag}</span>
          <span className="text-[10px] font-black text-slate-400">{DISC_LABEL[d.entityType]}: «{d.entityName}»</span>
        </div>
        <p className="mt-1.5 line-clamp-2 text-sm font-black leading-7 text-slate-800 group-hover:text-violet-700">{d.question}</p>
        <p className="mt-1 flex items-center gap-2 text-[11px] font-bold text-slate-400">
          <span>{faDate(d.createdAt)}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2 py-0.5 font-black text-slate-500">
            <MessageCircle className="h-3 w-3" />{toFa(d.replyCount)} پاسخ
          </span>
          {hasNew ? <span className="rounded-full bg-rose-50 px-2 py-0.5 font-black text-rose-600">{toFa(d.unreadReplies ?? 0)} پاسخ جدید</span> : null}
        </p>
      </div>
    </Link>
  );
}

function ReplyRow({ r }: { r: MyReply }) {
  return (
    <Link
      href={discussionHref(r.entityType, r.entitySlug, r.discussionId)}
      className="group flex items-start gap-3 rounded-2xl border border-slate-100 bg-white p-4 text-right shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"><Inbox className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <span className="text-[10px] font-black text-slate-400">{DISC_LABEL[r.entityType]}: «{r.entityName}» — در پاسخ به: {r.question.slice(0, 40)}</span>
        <p className="mt-1.5 line-clamp-2 text-sm font-black leading-7 text-slate-800 group-hover:text-emerald-700">{r.text}</p>
        <p className="mt-1 text-[11px] font-bold text-slate-400">{faDate(r.createdAt)}</p>
      </div>
    </Link>
  );
}

function MessagesDashboardPanel() {
  const [discussions, setDiscussions] = useState<MyDiscussion[]>([]);
  const [liked, setLiked] = useState<MyDiscussion[]>([]);
  const [myReplies, setMyReplies] = useState<MyReply[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/me/discussions", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setDiscussions(d.discussions ?? []);
        setLiked(d.liked ?? []);
        setMyReplies(d.replies ?? []);
        setLoading(false);
      })
      .catch(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const discPag = usePaginated(discussions, 6);
  const repPag = usePaginated(myReplies, 6);
  const likePag = usePaginated(liked, 6);

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="مرکز گفت‌وگو"
        title="گفت‌وگوهای من"
        subtitle="همهٔ گفت‌وگوها، پاسخ‌ها و لایک‌هایی که در صفحات محصول، نیاز و همراهی ثبت کرده‌ای، اینجا جمع می‌شوند. روی هرکدام بزن تا به همان صفحه بروی."
        icon={MessageCircle}
      />

      <DashboardMetricCards
        items={[
          { label: "گفت‌وگوهای من", value: toFa(discussions.length), detail: "پرسش‌های ثبت‌شده تو", icon: MessageCircle, tone: "violet" },
          { label: "پاسخ‌های من", value: toFa(myReplies.length), detail: "پاسخ‌هایی که نوشتی", icon: Inbox, tone: "sky" },
          { label: "لایک‌شده", value: toFa(liked.length), detail: "گفت‌وگوهایی که لایک کردی", icon: Heart, tone: "rose" },
        ]}
      />

      <SectionShell title="گفت‌وگوهای ثبت‌شده‌ی من" subtitle="پرسش‌هایی که روی محصول/نیاز/همراهی ثبت کرده‌ای." icon={Inbox}>
        {loading ? (
          <p className="text-center text-sm font-bold text-slate-400">در حال بارگذاری…</p>
        ) : discussions.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm font-bold text-slate-400">
            هنوز گفت‌وگویی ثبت نکرده‌ای. در بخش «گفت‌وگوها»ی هر محصول/نیاز/همراهی پرسشت را بنویس.
          </p>
        ) : (
          <><div className="space-y-3">{discPag.pageItems.map((d) => <DiscussionRow key={d.id} d={d} />)}</div>
          <Paginator page={discPag.page} pageCount={discPag.pageCount} onChange={discPag.setPage} total={discPag.total} perPage={6} /></>
        )}
      </SectionShell>

      <SectionShell title="پاسخ‌های من" subtitle="پاسخ‌هایی که زیر گفت‌وگوها نوشته‌ای." action="" icon={Inbox}>
        {loading ? (
          <p className="text-center text-sm font-bold text-slate-400">در حال بارگذاری…</p>
        ) : myReplies.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm font-bold text-slate-400">
            هنوز پاسخی ثبت نکرده‌ای. زیر هر گفت‌وگو می‌توانی پاسخ بنویسی.
          </p>
        ) : (
          <><div className="space-y-3">{repPag.pageItems.map((r) => <ReplyRow key={r.id} r={r} />)}</div>
          <Paginator page={repPag.page} pageCount={repPag.pageCount} onChange={repPag.setPage} total={repPag.total} perPage={6} /></>
        )}
      </SectionShell>

      <SectionShell title="گفت‌وگوهای لایک‌شده" subtitle="گفت‌وگوهایی که برایشان «مفید بود» زده‌ای." action="" icon={Heart}>
        {loading ? (
          <p className="text-center text-sm font-bold text-slate-400">در حال بارگذاری…</p>
        ) : liked.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm font-bold text-slate-400">
            هنوز گفت‌وگویی را لایک نکرده‌ای. زیر هر گفت‌وگو دکمهٔ «مفید بود» را بزن.
          </p>
        ) : (
          <><div className="space-y-3">{likePag.pageItems.map((d) => <DiscussionRow key={d.id} d={d} />)}</div>
          <Paginator page={likePag.page} pageCount={likePag.pageCount} onChange={likePag.setPage} total={likePag.total} perPage={6} /></>
        )}
      </SectionShell>
    </div>
  );
}


type InteractionItem = { entityType: "product" | "need" | "campaign"; slug: string; title: string; subtitle: string | null; category: string | null; cover: string | null };
type ReminderItem = { launchKey: string; createdAt: string };
type MyInteractions = { saved: InteractionItem[]; supported: InteractionItem[]; following: InteractionItem[]; voted: InteractionItem[]; reminders: ReminderItem[] };

const EMPTY_INTERACTIONS: MyInteractions = { saved: [], supported: [], following: [], voted: [], reminders: [] };

function toFa(n: number) {
  return n.toLocaleString("fa-IR");
}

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

function useMyInteractions() {
  const [data, setData] = useState<MyInteractions>(EMPTY_INTERACTIONS);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    fetch("/api/me/interactions", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setData({ saved: d.saved ?? [], supported: d.supported ?? [], following: d.following ?? [], voted: d.voted ?? [], reminders: d.reminders ?? [] });
        setLoading(false);
      })
      .catch(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  // حذف یک تعامل از داشبورد (خوش‌بینانه + persist با toggle-off)
  const removeInteraction = (type: RemovableType, item: InteractionItem) => {
    const key = LIST_KEY[type];
    setData((d) => ({ ...d, [key]: d[key].filter((x) => !(x.entityType === item.entityType && x.slug === item.slug)) }));
    fetch("/api/interactions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ entityType: item.entityType, slug: item.slug, type }),
    }).catch(() => {});
  };

  const removeReminder = (launchKey: string) => {
    setData((d) => ({ ...d, reminders: d.reminders.filter((r) => r.launchKey !== launchKey) }));
    fetch(`/api/launch-reminders?launchKey=${encodeURIComponent(launchKey)}`, { method: "DELETE", credentials: "include" }).catch(() => {});
  };

  return { data, loading, removeInteraction, removeReminder };
}

// مودال تأیید حذف — قابل استفاده مجدد در داشبورد
// مودالِ پایه: با Portal به body می‌رود تا از والدِ transform‌دارِ پنل خارج شود (وگرنه `fixed`
// نسبت به همان والد جا می‌گیرد، تمام‌صفحه نمی‌شود و کاربر باید اسکرول کند). اسکرولِ پس‌زمینه هم قفل می‌شود.
function ModalPortal({ onClose, className, children }: { onClose?: () => void; className?: string; children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
    };
  }, []);
  if (!mounted) return null;
  return createPortal(
    <div className={cn("fixed inset-0 z-[200] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm", className)} dir="rtl" onClick={onClose}>
      {children}
    </div>,
    document.body,
  );
}

function ConfirmDeleteModal({ message, title = "حذف از داشبورد", confirmLabel = "حذف", onConfirm, onCancel }: { message: string; title?: string; confirmLabel?: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <ModalPortal onClose={onCancel}>
      <div className="dashboard-panel-enter w-full max-w-sm overflow-hidden rounded-[1.8rem] border border-rose-100 bg-white text-right shadow-[0_30px_90px_rgba(76,29,149,0.18)]" onClick={(e) => e.stopPropagation()}>
        <div className="relative bg-gradient-to-l from-rose-50 via-white to-violet-50 p-5">
          <button type="button" onClick={onCancel} className="group absolute left-4 top-4 grid h-8 w-8 place-items-center rounded-full bg-white/80 text-slate-400 ring-1 ring-slate-100 transition hover:bg-white hover:text-slate-700"><X className="h-4 w-4 transition-transform duration-300 group-hover:rotate-90" /></button>
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-rose-100 text-rose-600 shadow-sm"><Trash2 className="h-5 w-5" /></span>
            <div>
              <h3 className="text-base font-black text-slate-900">{title}</h3>
              <p className="mt-1 text-[11px] font-bold text-rose-500">این عملیات بدون تایید انجام نمی‌شود.</p>
            </div>
          </div>
        </div>
        <div className="p-5 pt-4">
          <p className="text-sm font-bold leading-7 text-slate-500">{message}</p>
          <div className="mt-5 flex gap-2">
            <button type="button" onClick={onConfirm} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 text-sm font-black text-white shadow-lg shadow-rose-100 transition hover:-translate-y-0.5 hover:bg-rose-700">
              <Trash2 className="h-4 w-4" /> {confirmLabel}
            </button>
            <button type="button" onClick={onCancel} className="inline-flex h-11 items-center justify-center rounded-2xl bg-slate-100 px-5 text-sm font-black text-slate-600 transition hover:bg-slate-200">انصراف</button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}


function ProductEditModal({ product, onSave, onCancel }: { product: ProductDashboardItem; onSave: (values: ProductEditValues) => void; onCancel: () => void }) {
  const [values, setValues] = useState<ProductEditValues>({
    name: product.name,
    tagline: product.tagline,
    shortDescription: product.shortDescription,
    description: product.description,
    category: product.category,
    stage: product.stage,
    platform: product.platform,
    language: product.language,
    accessModel: product.accessModel,
    website: product.website,
    demoUrl: product.demoUrl,
    purchaseUrl: product.purchaseUrl,
    launchAt: product.launchAt,
    scheduledAt: product.scheduledAt,
    price: product.price,
    priceNote: product.priceNote,
    problem: product.problem,
    solution: product.solution,
    competitiveAdvantage: product.competitiveAdvantage,
    businessModel: product.businessModel,
    targetMarkets: product.targetMarkets,
    tags: product.tags,
    contactMethods: product.contactMethods,
    email: product.email,
    telegram: product.telegram,
    socialNetwork: product.socialNetwork ?? "",
    socialUrl: product.socialUrl ?? product.telegram ?? "",
    phone: product.phone,
    allowVotes: product.allowVotes,
    allowDiscussions: product.allowDiscussions,
    allowSupport: product.allowSupport,
    features: product.features,
    suitableFor: product.suitableFor,
    faq: product.faq,
    badges: product.badges,
    relatedProducts: product.relatedProducts,
    relatedLinks: product.relatedLinks,
    notes: product.notes,
  });
  const [featuresText, setFeaturesText] = useState(dashboardTextFromList(product.features));
  const [suitableForText, setSuitableForText] = useState(dashboardTextFromList(product.suitableFor));
  const [relatedProductsText, setRelatedProductsText] = useState(dashboardTextFromList(product.relatedProducts));
  const [faqQuestion, setFaqQuestion] = useState("");
  const [faqAnswer, setFaqAnswer] = useState("");
  const [badgeDraft, setBadgeDraft] = useState<ProductBadgeItem>({ title: "", type: "", description: "", imageUrl: "", link: "" });

  const set = <K extends keyof ProductEditValues>(key: K, value: ProductEditValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const setBadge = <K extends keyof ProductBadgeItem>(key: K, value: ProductBadgeItem[K]) => setBadgeDraft((current) => ({ ...current, [key]: value }));

  function addFaqItem() {
    const question = faqQuestion.trim();
    const answer = faqAnswer.trim();
    if (!question || !answer || values.faq.length >= 8) return;
    set("faq", [...values.faq, { question, answer }]);
    setFaqQuestion("");
    setFaqAnswer("");
  }

  function addBadgeItem() {
    const title = badgeDraft.title.trim();
    if (!title || values.badges.length >= 8) return;
    const exists = values.badges.some((badge) => badge.title.trim() === title);
    if (exists) {
      showDashboardToast({ type: "warning", title: "این نشان قبلاً اضافه شده است" });
      return;
    }
    set("badges", [
      ...values.badges,
      {
        title,
        type: badgeDraft.type?.trim() || "نشان",
        description: badgeDraft.description?.trim() || "",
        imageUrl: badgeDraft.imageUrl?.trim() || "",
        link: badgeDraft.link?.trim() || "",
      },
    ]);
    setBadgeDraft({ title: "", type: "", description: "", imageUrl: "", link: "" });
  }

  function submit() {
    const name = values.name.trim();
    if (!name) {
      showDashboardToast({ type: "warning", title: "نام محصول را وارد کن" });
      return;
    }
    onSave({
      ...values,
      name,
      tagline: values.tagline.trim(),
      shortDescription: values.shortDescription.trim(),
      description: values.description.trim(),
      category: values.category.trim(),
      platform: values.platform.trim(),
      language: values.language.trim(),
      accessModel: values.accessModel.trim(),
      website: values.website.trim(),
      demoUrl: values.demoUrl.trim(),
      purchaseUrl: "",
      price: "",
      priceNote: "",
      email: values.email.trim(),
      telegram: (values.socialUrl || values.telegram).trim(),
      socialNetwork: values.socialNetwork.trim(),
      socialUrl: (values.socialUrl || values.telegram).trim(),
      phone: values.phone.trim(),
      problem: values.problem.trim(),
      solution: values.solution.trim(),
      competitiveAdvantage: values.competitiveAdvantage.trim(),
      notes: values.notes.trim(),
      features: dashboardListFromText(featuresText),
      suitableFor: dashboardListFromText(suitableForText),
      relatedProducts: dashboardListFromText(relatedProductsText),
      faq: values.faq.map((item) => ({ question: item.question.trim(), answer: item.answer.trim() })).filter((item) => item.question && item.answer),
      badges: values.badges
        .map((badge) => ({
          title: badge.title.trim(),
          type: badge.type?.trim() || "نشان",
          description: badge.description?.trim() || "",
          imageUrl: badge.imageUrl?.trim() || "",
          link: badge.link?.trim() || "",
        }))
        .filter((badge) => badge.title),
    });
  }

  return (
    <ModalPortal onClose={onCancel}>
      <div className="ravaj-scroll dashboard-panel-enter max-h-[calc(100dvh-32px)] w-full max-w-4xl overflow-auto rounded-[1.8rem] border border-slate-100 bg-white text-right shadow-[0_30px_90px_rgba(76,29,149,0.18)]" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 border-b border-slate-100 bg-white/92 px-5 py-4 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-600"><Pencil className="h-5 w-5" /></span>
              <div>
                <h3 className="text-base font-black text-slate-900">ویرایش محصول</h3>
                <p className="mt-1 text-[11px] font-bold text-slate-400">فیلدهای اصلی فرم ثبت محصول اینجا هم قابل ویرایش هستند.</p>
              </div>
            </div>
            <button type="button" onClick={onCancel} className="grid h-9 w-9 place-items-center rounded-2xl bg-slate-50 text-slate-400 ring-1 ring-slate-100 transition hover:bg-rose-50 hover:text-rose-600"><X className="h-4 w-4" /></button>
          </div>
        </div>

        <div className="grid gap-4 p-5 lg:grid-cols-2">
          <section className="rounded-[1.4rem] border border-slate-100 bg-slate-50/60 p-4 lg:col-span-2">
            <div className="mb-3 flex items-center gap-2 text-sm font-black text-slate-900"><Box className="h-4 w-4 text-violet-600" /> اطلاعات اصلی</div>
            <div className="grid gap-3 md:grid-cols-2">
              <DashboardEditInput label="نام محصول" value={values.name} onChange={(v) => set("name", v)} />
              <DashboardEditInput label="دسته‌بندی" value={values.category} onChange={(v) => set("category", v)} />
              <DashboardEditInput label="توضیح زیر عنوان" value={values.tagline} onChange={(v) => set("tagline", v)} maxLength={PRODUCT_TAGLINE_MAX_LENGTH} />
              <DashboardEditInput label="توضیح کوتاه" value={values.shortDescription} onChange={(v) => set("shortDescription", v)} maxLength={PRODUCT_SHORT_DESCRIPTION_MAX_LENGTH} />
              <div className="md:col-span-2">
                <DashboardEditTextArea label="معرفی کامل محصول" value={values.description} onChange={(v) => set("description", v)} maxLength={PRODUCT_DESCRIPTION_MAX_LENGTH} rows={5} />
              </div>
            </div>
          </section>

          <section className="rounded-[1.4rem] border border-slate-100 bg-white p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-black text-slate-900"><Star className="h-4 w-4 text-violet-600" /> درباره و ارزش محصول</div>
            <div className="space-y-3">
              <DashboardEditTextArea label="مسئله‌ای که محصول حل می‌کند" value={values.problem} onChange={(v) => set("problem", v)} rows={3} />
              <DashboardEditTextArea label="راه‌حل / ارزش پیشنهادی" value={values.solution} onChange={(v) => set("solution", v)} rows={3} />
              <DashboardEditInput label="مزیت رقابتی" value={values.competitiveAdvantage} onChange={(v) => set("competitiveAdvantage", v)} />
            </div>
          </section>

          <section className="rounded-[1.4rem] border border-slate-100 bg-white p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-black text-slate-900"><Link2 className="h-4 w-4 text-violet-600" /> پلتفرم، دسترسی و لینک‌ها</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <DashboardEditInput label="پلتفرم" value={values.platform} onChange={(v) => set("platform", v)} />
              <DashboardEditInput label="زبان" value={values.language} onChange={(v) => set("language", v)} />
              <DashboardEditInput label="نوع دسترسی" value={values.accessModel} onChange={(v) => set("accessModel", v)} />
              <div className="sm:col-span-2">
                <DashboardEditInput label="لینک رسمی" value={values.website} onChange={(v) => set("website", v)} dir="ltr" />
              </div>
              <div className="sm:col-span-2">
                <DashboardEditInput label="لینک مشاهده محصول" value={values.demoUrl} onChange={(v) => set("demoUrl", v)} dir="ltr" />
              </div>
              <div className="sm:col-span-2 grid gap-3 sm:grid-cols-2">
                <DashboardEditInput label="ایمیل تماس" value={values.email} onChange={(v) => set("email", v)} dir="ltr" />
                <DashboardEditInput label="تلفن تماس" value={values.phone} onChange={(v) => set("phone", v)} dir="ltr" />
                <DashboardEditSelect label="نوع شبکه اجتماعی" value={values.socialNetwork} onChange={(v) => set("socialNetwork", v)} options={PRODUCT_EDIT_SOCIAL_NETWORKS} placeholder="انتخاب شبکه" />
                <DashboardEditInput label="لینک یا آیدی شبکه اجتماعی" value={values.socialUrl || values.telegram} onChange={(v) => { set("socialUrl", v); set("telegram", v); }} dir="ltr" />
              </div>
            </div>
          </section>

          <section className="rounded-[1.4rem] border border-slate-100 bg-white p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-black text-slate-900"><ClipboardList className="h-4 w-4 text-violet-600" /> ویژگی‌ها و مناسب برای</div>
            <div className="space-y-3">
              <DashboardEditTextArea label="ویژگی‌های کلیدی" hint="هر خط یک ویژگی." value={featuresText} onChange={setFeaturesText} rows={5} />
              <DashboardEditTextArea label="مناسب برای" hint="هر خط یک مخاطب." value={suitableForText} onChange={setSuitableForText} rows={5} />
            </div>
          </section>

          <section className="rounded-[1.4rem] border border-slate-100 bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-black text-slate-900"><HelpCircle className="h-4 w-4 text-violet-600" /> پرسش‌های متداول</div>
              <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-black text-violet-700 ring-1 ring-violet-100">{values.faq.length.toLocaleString("fa-IR")} / ۸</span>
            </div>
            <div className="space-y-2 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-100">
              <DashboardEditInput label="سؤال" value={faqQuestion} onChange={setFaqQuestion} />
              <DashboardEditTextArea label="پاسخ" value={faqAnswer} onChange={setFaqAnswer} rows={2} />
              <button type="button" onClick={addFaqItem} disabled={!faqQuestion.trim() || !faqAnswer.trim() || values.faq.length >= 8} className="inline-flex h-10 items-center gap-2 rounded-2xl bg-violet-700 px-4 text-xs font-black text-white transition hover:bg-violet-800 disabled:opacity-50"><Plus className="h-4 w-4" /> افزودن پرسش</button>
            </div>
            {values.faq.length ? (
              <div className="mt-3 space-y-2">
                {values.faq.map((item, index) => (
                  <article key={`${item.question}-${index}`} className="rounded-2xl border border-slate-100 bg-white p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-black text-slate-900">{item.question}</p>
                        <p className="mt-1 whitespace-pre-line text-[11px] font-bold leading-6 text-slate-500">{item.answer}</p>
                      </div>
                      <button type="button" onClick={() => set("faq", values.faq.filter((_, itemIndex) => itemIndex !== index))} className="grid h-8 w-8 shrink-0 place-items-center rounded-xl text-slate-300 transition hover:bg-rose-50 hover:text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}
          </section>

          <section className="rounded-[1.4rem] border border-slate-100 bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-black text-slate-900"><Award className="h-4 w-4 text-violet-600" /> نشان‌ها، رتبه‌ها و مجوزها</div>
              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-black text-amber-700 ring-1 ring-amber-100">{values.badges.length.toLocaleString("fa-IR")} / ۸</span>
            </div>
            <div className="grid gap-2 rounded-2xl bg-amber-50/50 p-3 ring-1 ring-amber-100 sm:grid-cols-2">
              <DashboardEditInput label="عنوان نشان" value={badgeDraft.title} onChange={(v) => setBadge("title", v)} />
              <DashboardEditInput label="نوع" value={badgeDraft.type ?? ""} onChange={(v) => setBadge("type", v)} placeholder="نشان / رتبه / مجوز" />
              <DashboardEditInput label="لینک مرجع" value={badgeDraft.link ?? ""} onChange={(v) => setBadge("link", v)} dir="ltr" />
              <DashboardEditInput label="تصویر نشان" value={badgeDraft.imageUrl ?? ""} onChange={(v) => setBadge("imageUrl", v)} dir="ltr" />
              <div className="sm:col-span-2">
                <DashboardEditTextArea label="توضیح" value={badgeDraft.description ?? ""} onChange={(v) => setBadge("description", v)} rows={2} />
              </div>
              <button type="button" onClick={addBadgeItem} disabled={!badgeDraft.title.trim() || values.badges.length >= 8} className="inline-flex h-10 w-fit items-center gap-2 rounded-2xl bg-amber-500 px-4 text-xs font-black text-white transition hover:bg-amber-600 disabled:opacity-50"><Plus className="h-4 w-4" /> افزودن نشان</button>
            </div>
            {values.badges.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {values.badges.map((badge, index) => (
                  <span key={`${badge.title}-${index}`} className="group inline-flex items-center gap-2 rounded-2xl bg-white px-3 py-2 text-xs font-black text-slate-700 ring-1 ring-amber-100">
                    <span className="text-amber-700">{badge.type || "نشان"}</span>
                    {badge.title}
                    <button type="button" onClick={() => set("badges", values.badges.filter((_, itemIndex) => itemIndex !== index))} className="grid h-5 w-5 place-items-center rounded-full text-slate-300 transition group-hover:text-rose-500"><X className="h-3.5 w-3.5" /></button>
                  </span>
                ))}
              </div>
            ) : null}
          </section>

          <section className="rounded-[1.4rem] border border-slate-100 bg-white p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-black text-slate-900"><Link2 className="h-4 w-4 text-violet-600" /> محصولات مرتبط و یادداشت‌ها</div>
            <div className="space-y-3">
              <DashboardEditTextArea label="محصولات مرتبط" hint="هر خط نام یا اسلاگ یک محصول." value={relatedProductsText} onChange={setRelatedProductsText} rows={4} />
              <DashboardEditTextArea label="یادداشت‌های اضافی" value={values.notes} onChange={(v) => set("notes", v)} rows={3} />
            </div>
          </section>
        </div>

        <div className="sticky bottom-0 z-10 flex gap-2 border-t border-slate-100 bg-white/92 px-5 py-4 backdrop-blur-xl">
          <button type="button" onClick={submit} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-sm font-black text-white transition hover:-translate-y-0.5 hover:bg-violet-800">
            <CheckCircle2 className="h-4 w-4" /> ذخیره تغییرات
          </button>
          <button type="button" onClick={onCancel} className="inline-flex h-11 items-center justify-center rounded-2xl bg-slate-100 px-5 text-sm font-black text-slate-600 transition hover:bg-slate-200">انصراف</button>
        </div>
      </div>
    </ModalPortal>
  );
}

function DashboardEditInput({ label, value, onChange, placeholder, maxLength, dir = "rtl" }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; maxLength?: number; dir?: "rtl" | "ltr" }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-black text-slate-600">{label}</span>
      <div className="relative">
        <input
          value={value}
          maxLength={maxLength}
          dir={dir}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-300 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
        />
        {maxLength ? <span className="pointer-events-none absolute bottom-1.5 left-2 rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-black text-slate-400">{value.length}/{maxLength}</span> : null}
      </div>
    </label>
  );
}

type DashboardSelectOption = string | { value: string; label: string };

function DashboardEditSelect({ label, value, onChange, options, placeholder = "انتخاب کن" }: { label: string; value: string; onChange: (value: string) => void; options: DashboardSelectOption[]; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const normalizedOptions = options.map((option) => typeof option === "string" ? { value: option, label: option } : option);
  const selectedLabel = normalizedOptions.find((option) => option.value === value)?.label || placeholder;

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const choose = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative">
      <span className="mb-1.5 block text-xs font-black text-slate-600">{label}</span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(e) => e.stopPropagation()}
        className={cn(
          "group flex h-11 w-full items-center justify-between gap-3 rounded-2xl border bg-white px-3 text-right text-sm font-bold outline-none transition",
          open ? "border-violet-300 ring-4 ring-violet-100" : "border-slate-200 hover:border-violet-200 hover:bg-violet-50/40",
          value ? "text-slate-800" : "text-slate-400",
        )}
      >
        <span className="min-w-0 flex-1 truncate">{selectedLabel}</span>
        <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-xl bg-slate-50 text-slate-400 transition group-hover:bg-white group-hover:text-violet-600", open && "rotate-180 bg-violet-50 text-violet-700")}>
          <ChevronDown className="h-4 w-4" />
        </span>
      </button>
      {open ? (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-[80] overflow-hidden rounded-2xl border border-violet-100 bg-white p-1.5 text-right shadow-[0_24px_70px_rgba(49,32,105,0.18)] ring-1 ring-violet-50" role="listbox">
          <button
            type="button"
            onClick={() => choose("")}
            className={cn("flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-black transition", !value ? "bg-violet-50 text-violet-700" : "text-slate-400 hover:bg-slate-50 hover:text-slate-600")}
            role="option"
            aria-selected={!value}
          >
            <span>{placeholder}</span>
            {!value ? <CheckCircle2 className="h-4 w-4" /> : null}
          </button>
          <div className="max-h-60 overflow-y-auto py-1">
            {normalizedOptions.map((option) => {
              const selected = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => choose(option.value)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-xs font-black transition",
                    selected ? "bg-violet-600 text-white shadow-sm shadow-violet-100" : "text-slate-600 hover:bg-violet-50 hover:text-violet-700",
                  )}
                  role="option"
                  aria-selected={selected}
                >
                  <span className="truncate">{option.label}</span>
                  {selected ? <CheckCircle2 className="h-4 w-4" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DashboardEditTextArea({ label, value, onChange, placeholder, maxLength, rows = 3, hint }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; maxLength?: number; rows?: number; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-black text-slate-600">{label}</span>
      {hint ? <span className="mb-1.5 block text-[11px] font-bold leading-5 text-slate-400">{hint}</span> : null}
      <div className="relative">
        <textarea
          value={value}
          rows={rows}
          maxLength={maxLength}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          className="w-full resize-none rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold leading-7 text-slate-700 outline-none transition placeholder:text-slate-300 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
        />
        {maxLength ? <span className="pointer-events-none absolute bottom-2 left-3 rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-black text-slate-400">{value.length}/{maxLength}</span> : null}
      </div>
    </label>
  );
}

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

// صفحه‌بندیِ سادهٔ قابل‌استفادهٔ مجدد در همهٔ گریدهای داشبورد
function usePaginated<T>(items: T[], perPage: number) {
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(items.length / perPage));
  const safePage = Math.min(page, pageCount);
  const start = (safePage - 1) * perPage;
  const pageItems = items.slice(start, start + perPage);
  return { page: safePage, setPage, pageCount, pageItems, start, total: items.length };
}

function Paginator({ page, pageCount, onChange, total, perPage }: { page: number; pageCount: number; onChange: (p: number) => void; total: number; perPage: number }) {
  if (pageCount <= 1) return null;
  const from = (page - 1) * perPage + 1;
  const to = Math.min(page * perPage, total);
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1);
  return (
    <div className="mt-4 flex flex-col items-center justify-between gap-3 rounded-2xl border border-violet-100 bg-white px-4 py-3 sm:flex-row">
      <p className="text-[11px] font-black text-slate-500">نمایش {toFa(from)} تا {toFa(to)} از {toFa(total)} مورد</p>
      <div className="flex items-center gap-1.5">
        <button type="button" disabled={page === 1} onClick={() => onChange(page - 1)} className="grid h-8 w-8 place-items-center rounded-xl border border-violet-100 bg-white text-violet-700 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
        {pages.map((p) => (
          <button key={p} type="button" onClick={() => onChange(p)} className={cn("h-8 min-w-8 rounded-xl px-2 text-xs font-black transition", p === page ? "bg-[#35108E] text-white" : "border border-violet-100 bg-white text-violet-700 hover:bg-violet-50")}>{toFa(p)}</button>
        ))}
        <button type="button" disabled={page === pageCount} onClick={() => onChange(page + 1)} className="grid h-8 w-8 place-items-center rounded-xl border border-violet-100 bg-white text-violet-700 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

// اسکلت گرید کارت‌ها — هم‌شکل و هم‌ارتفاعِ کارت‌های واقعی تا هنگام بارگذاری
// صفحه نپرد و انتقال به محتوای واقعی نرم باشد (به‌جای یک خط «در حال بارگذاری…»).
// compact برای کارت‌های ردیفی کوتاه (مثل یادآوری‌های لانچ) است.
function CardGridSkeleton({ count = 3, compact = false }: { count?: number; compact?: boolean }) {
  if (compact) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="flex min-h-[72px] items-center gap-3 rounded-2xl border border-slate-100 bg-white p-4">
            <span className="h-10 w-10 shrink-0 animate-pulse rounded-2xl bg-slate-100" />
            <div className="min-w-0 flex-1 space-y-2">
              <span className="block h-3.5 w-2/3 animate-pulse rounded bg-slate-100" />
              <span className="block h-3 w-1/3 animate-pulse rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="grid items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex h-full min-h-[150px] flex-col rounded-2xl border border-slate-100 bg-white p-4">
          <div className="mb-2 flex items-center gap-2">
            <span className="h-9 w-9 shrink-0 animate-pulse rounded-xl bg-slate-100" />
            <span className="h-4 w-14 animate-pulse rounded-full bg-slate-100" />
          </div>
          <span className="h-3.5 w-3/4 animate-pulse rounded bg-slate-100" />
          <span className="mt-2 h-3 w-full animate-pulse rounded bg-slate-100" />
          <span className="mt-1.5 h-3 w-2/3 animate-pulse rounded bg-slate-100" />
          <span className="mt-auto block h-3 w-16 animate-pulse rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

function InteractionGrid({ items, empty, onDelete, perPage = 9, loading = false, skeletonCount = 3 }: { items: InteractionItem[]; empty: string; onDelete?: (item: InteractionItem) => void; perPage?: number; loading?: boolean; skeletonCount?: number }) {
  const [confirm, setConfirm] = useState<InteractionItem | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const keyOf = (i: InteractionItem) => `${i.entityType}:${i.slug}`;
  const { page, setPage, pageCount, pageItems, total } = usePaginated(items, perPage);

  // اسکلت بارگذاری هم‌شکلِ کارت‌های واقعی تا ارتفاع پایدار بماند و صفحه نپرد
  if (loading) {
    return <CardGridSkeleton count={skeletonCount} />;
  }

  if (items.length === 0) {
    return <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm font-bold text-slate-400">{empty}</p>;
  }

  const doDelete = () => {
    if (!confirm) return;
    const k = keyOf(confirm);
    const target = confirm;
    setConfirm(null);
    setRemoving(k); // انیمیشن خروج
    window.setTimeout(() => {
      onDelete?.(target);
      setRemoving(null);
    }, 230);
  };

  return (
    <>
      <div className="grid items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {pageItems.map((item) => {
          const k = keyOf(item);
          return (
            <div key={k} className={cn("group relative h-full transition-all duration-200 ease-out", removing === k && "scale-95 opacity-0")}>
              <Link
                href={`${DETAIL_PREFIX[item.entityType]}${encodeURIComponent(item.slug)}`}
                className="flex h-full flex-col rounded-2xl border border-slate-100 bg-white p-4 text-right shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md"
              >
                <div className="mb-2 flex items-center gap-2">
                  {item.cover ? (
                    <span className="h-9 w-9 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.cover} alt="" className="h-full w-full object-cover" />
                    </span>
                  ) : (
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-50 text-lg" aria-hidden="true">{emojiFor(`${item.entityType}:${item.slug}`)}</span>
                  )}
                  <span className="inline-block rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-black text-violet-600">{ENTITY_LABEL[item.entityType]}</span>
                </div>
                <p className="line-clamp-1 text-sm font-black text-slate-900 group-hover:text-violet-700">{item.title}</p>
                <p className="mt-1 line-clamp-2 min-h-[3rem] text-xs font-bold leading-6 text-slate-500">{item.subtitle || item.category || "رواج"}</p>
                <span className="mt-auto pt-2 text-[11px] font-black text-violet-600">مشاهده ←</span>
              </Link>
              {onDelete ? (
                <button
                  type="button"
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); setConfirm(item); }}
                  aria-label="حذف از داشبورد"
                  className="absolute left-2 top-2 z-10 grid h-8 w-8 place-items-center rounded-full border border-slate-100 bg-white/95 text-slate-400 opacity-0 shadow-sm transition hover:scale-110 hover:border-rose-200 hover:text-rose-500 focus:opacity-100 group-hover:opacity-100"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
      <Paginator page={page} pageCount={pageCount} onChange={setPage} total={total} perPage={perPage} />
      {confirm ? (
        <ConfirmDeleteModal message={`«${confirm.title}» از این بخش داشبورد حذف شود؟`} onConfirm={doDelete} onCancel={() => setConfirm(null)} />
      ) : null}
    </>
  );
}

function SavedDashboardPanel() {
  const { data, loading, removeInteraction } = useMyInteractions();

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="پیگیری‌های من"
        title="ذخیره‌شده‌ها"
        subtitle="محصول‌ها، نیازها و همراهی‌هایی که در رواج ذخیره کرده‌ای، اینجا جمع می‌شوند."
        icon={Bookmark}
      />
      <DashboardMetricCards
        items={[
          { label: "ذخیره‌شده", value: toFa(data.saved.length), detail: "همه ذخیره‌های تو", icon: Bookmark, tone: "violet" },
          { label: "محصول", value: toFa(data.saved.filter((i) => i.entityType === "product").length), detail: "محصول ذخیره‌شده", icon: Box, tone: "emerald" },
          { label: "نیاز و همراهی", value: toFa(data.saved.filter((i) => i.entityType !== "product").length), detail: "نیاز و همراهی", icon: Lightbulb, tone: "orange" },
        ]}
      />

      <SectionShell title="ذخیره‌شده‌ها" subtitle="آیتم‌هایی که ذخیره کرده‌ای." action="" icon={Bookmark}>
        <InteractionGrid loading={loading} items={data.saved} onDelete={(item) => removeInteraction("save", item)} empty="هنوز چیزی ذخیره نکرده‌ای. از کارت هر محصول/نیاز دکمهٔ «ذخیره» را بزن." />
      </SectionShell>
    </div>
  );
}

function FollowingDashboardPanel() {
  const { data, loading, removeInteraction } = useMyInteractions();

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="پیگیری‌های من"
        title="دنبال‌شده‌ها"
        subtitle="محصول‌ها، نیازها و همراهی‌هایی که دنبال می‌کنی تا از آپدیت‌هایشان باخبر شوی."
        icon={Bell}
      />
      <DashboardMetricCards
        items={[
          { label: "دنبال‌شده", value: toFa(data.following.length), detail: "همه دنبال‌کرده‌های تو", icon: Bell, tone: "emerald" },
          { label: "محصول", value: toFa(data.following.filter((i) => i.entityType === "product").length), detail: "محصول دنبال‌شده", icon: Box, tone: "violet" },
          { label: "نیاز و همراهی", value: toFa(data.following.filter((i) => i.entityType !== "product").length), detail: "نیاز و همراهی", icon: Lightbulb, tone: "orange" },
        ]}
      />

      <SectionShell title="دنبال‌شده‌ها" subtitle="آیتم‌هایی که دنبال می‌کنی." action="" icon={Bell}>
        <InteractionGrid loading={loading} items={data.following} onDelete={(item) => removeInteraction("follow", item)} empty="هنوز چیزی را دنبال نمی‌کنی. از کارت یا صفحهٔ هر محصول/نیاز دکمهٔ «دنبال کردن» را بزن." />
      </SectionShell>
    </div>
  );
}

function RemindersDashboardPanel() {
  const { data, loading, removeReminder } = useMyInteractions();
  const [confirm, setConfirm] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const doDelete = () => {
    if (!confirm) return;
    const key = confirm;
    setConfirm(null);
    setRemoving(key);
    window.setTimeout(() => {
      removeReminder(key);
      setRemoving(null);
    }, 230);
  };

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="پیگیری‌های من"
        title="یادآوری‌های لانچ"
        subtitle="لانچ‌هایی که برایشان یادآوری گذاشته‌ای؛ موقع لانچ خبرت می‌کنیم."
        icon={CalendarCheck}
      />
      <DashboardMetricCards
        items={[
          { label: "یادآوری فعال", value: toFa(data.reminders.length), detail: "یادآوری‌های لانچ تو", icon: CalendarCheck, tone: "orange" },
        ]}
      />

      <SectionShell title="یادآوری‌های لانچ" subtitle="لانچ‌هایی که برایشان یادآوری گذاشته‌ای." action="" icon={CalendarCheck}>
        {loading ? (
          <CardGridSkeleton compact />
        ) : data.reminders.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm font-bold text-slate-400">هنوز یادآوری لانچی فعال نکرده‌ای. از بخش «لانچ‌های بعدی» در صفحهٔ اصلی دکمهٔ «یادآوری لانچ» را بزن.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.reminders.map((r, i) => (
              <div key={`${r.launchKey}-${i}`} className={cn("group relative flex items-center gap-3 rounded-2xl border border-orange-100 bg-orange-50/50 p-4 transition-all duration-200 ease-out", removing === r.launchKey && "scale-95 opacity-0")}>
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-orange-500"><Bell className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-black text-slate-900">{r.launchKey}</p>
                  <p className="text-[11px] font-bold text-slate-500">یادآوری فعال است</p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirm(r.launchKey)}
                  aria-label="حذف یادآوری"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-orange-100 bg-white/95 text-slate-400 opacity-0 shadow-sm transition hover:scale-110 hover:border-rose-200 hover:text-rose-500 focus:opacity-100 group-hover:opacity-100"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </SectionShell>

      {confirm ? (
        <ConfirmDeleteModal message={`یادآوری لانچ «${confirm}» حذف شود؟`} onConfirm={doDelete} onCancel={() => setConfirm(null)} />
      ) : null}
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
  const [data, setData] = useState<ReferralData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("");
  const [inviteTo, setInviteTo] = useState("");
  const [inviteMsg, setInviteMsg] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    fetch("/api/me/referrals", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { if (d?.code) setData(d as ReferralData); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const referralCode = data?.code ?? "------";
  const referralLink = data?.code ? `${origin || "https://ravaj.app"}/?ref=${data.code}` : "";
  const inviteText = `سلام! من در «رواج» هستم؛ جای کشف و معرفی محصولات و ایده‌های خوب. با این لینک عضو شو: ${referralLink}`;

  const successful = data?.successful ?? 0;
  const pending = data?.pending ?? 0;
  const creditEarned = data?.creditEarned ?? 0;
  const friends = data?.friends ?? [];
  const rewardFa = (data?.rewardPerInvite ?? 20000).toLocaleString("fa-IR");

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
    if (!referralLink) return;
    const to = inviteTo.trim();
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: "دعوت به رواج", text: inviteText, url: referralLink });
        setInviteMsg("پنجرهٔ اشتراک‌گذاری باز شد ✓");
        window.setTimeout(() => setInviteMsg(""), 2600);
        return;
      } catch { /* کاربر لغو کرد یا پشتیبانی نشد → کپی */ }
    }
    navigator.clipboard?.writeText(inviteText).catch(() => undefined);
    setInviteMsg(to ? `پیام دعوت کپی شد — برای «${to}» بفرست ✓` : "پیام دعوت کپی شد ✓");
    window.setTimeout(() => setInviteMsg(""), 2600);
  };

  return (
    <div className="dashboard-panel-enter space-y-5">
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
              <p className="mt-1 text-xs font-bold text-slate-500">این لینک مخصوص توست؛ هرکس با آن ثبت‌نام کند به نام تو ثبت می‌شود و {rewardFa} تومان اعتبار می‌گیری.</p>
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
              <p className="mt-1 text-xs font-bold text-slate-500">مخاطب را وارد کن؛ پیام آماده با لینک اختصاصی‌ات کپی/اشتراک می‌شود.</p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_170px]">
            <input
              dir="ltr"
              value={inviteTo}
              onChange={(e) => setInviteTo(e.target.value)}
              placeholder="example@email.com / 0912..."
              className="h-[54px] rounded-[22px] border border-violet-100 bg-white px-4 text-left text-sm font-extrabold text-slate-700 outline-none transition placeholder:text-slate-300 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
            />
            <button
              type="button"
              onClick={sendQuickInvite}
              disabled={!referralLink}
              className="group relative h-[54px] overflow-hidden rounded-[22px] bg-gradient-to-l from-violet-700 to-purple-500 text-sm font-black text-white shadow-[0_8px_20px_rgba(124,58,237,0.12)] transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.24),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-130%] group-hover:opacity-100" />
              <span className="relative inline-flex items-center gap-2">
                ارسال دعوت
                <Send className="h-4 w-4" />
              </span>
            </button>
          </div>
          {inviteMsg ? <p className="mt-3 text-xs font-black text-emerald-600">{inviteMsg}</p> : null}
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
  reached: boolean;
  giftStatus: string;
  createdAt: string;
};

function RewardsDashboardPanel() {
  const [campaigns, setCampaigns] = useState<TrackedCampaign[] | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/me/campaign-tracking", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { if (active) setCampaigns(Array.isArray(d.campaigns) ? (d.campaigns as TrackedCampaign[]) : []); })
      .catch(() => active && setCampaigns([]));
    return () => { active = false; };
  }, []);

  const loading = campaigns === null;
  // هر پرداختِ موفقِ همراهی = یک پاداش/هدیه با کدِ هدیهٔ خودش.
  const rewards: RewardItem[] = (campaigns ?? []).flatMap((c) =>
    c.myPayments
      .filter((p) => p.success)
      .map((p) => ({
        orderCode: p.orderCode,
        gift: p.title,
        campaignTitle: c.title,
        campaignHref: c.href,
        amount: p.amount,
        reached: c.progress >= 100,
        giftStatus: c.giftStatus,
        createdAt: p.createdAt,
      })),
  );
  const ready = rewards.filter((r) => giftDeliveryDisplay(r.giftStatus, r.reached).done).length;
  const pending = rewards.length - ready;

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="پاداش‌های من"
        title="پاداش‌ها"
        subtitle="هدیه و امتیاز ویژهٔ هر همراهی (کد تخفیف، پیش‌دسترسی، استفاده رایگان) که با پرداختت به دست آورده‌ای، همراه با کد هدیه و وضعیت دریافت، این‌جاست."
        icon={Gift}
      />
      <DashboardMetricCards
        items={[
          { label: "کل پاداش‌ها", value: toFa(rewards.length), detail: "هدیه", icon: Gift, tone: "violet" },
          { label: "آمادهٔ دریافت", value: toFa(ready), detail: "همراهیِ به‌هدف‌رسیده", icon: CheckCircle2, tone: "emerald" },
          { label: "در انتظار", value: toFa(pending), detail: "تا رسیدن به هدف", icon: Clock, tone: "orange" },
        ]}
      />

      {loading ? (
        <SectionShell title="پاداش‌های فعال" subtitle="در حال بارگذاری پاداش‌هایت…" action="" icon={Gift}>
          <div className="space-y-3">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-20 animate-pulse rounded-2xl bg-slate-100" />
            ))}
          </div>
        </SectionShell>
      ) : rewards.length === 0 ? (
        <SectionShell title="پاداش‌های فعال" subtitle="پاداش‌هایی که از طریق همراهی‌هایت به دست آورده‌ای." action="" icon={Gift}>
          <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm font-bold text-slate-400">
            هنوز پاداشی نداری. وقتی از یک همراهیِ دارای هدیه پرداخت کنی، هدیه‌ات این‌جا با کد هدیه فعال می‌شود.
          </p>
        </SectionShell>
      ) : (
        <SectionShell title="هدیه‌ها و امتیازهای ویژهٔ تو" subtitle="کد هدیه را برای دریافت نگه دار؛ هدیه‌ها پس از رسیدن همراهی به هدف فعال می‌شوند." action="" icon={Gift}>
          <div className="space-y-3">
            {rewards.map((r) => (
              <article key={r.orderCode} className="flex flex-col gap-3 rounded-2xl border border-violet-100 bg-white p-4 text-right shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md sm:flex-row sm:items-center">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Gift className="h-6 w-6" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-black text-slate-900">{r.gift}</p>
                    {(() => {
                      const gd = giftDeliveryDisplay(r.giftStatus, r.reached);
                      return (
                        <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black", gd.cls)}>
                          {gd.done ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                          {gd.label}
                        </span>
                      );
                    })()}
                  </div>
                  <Link href={r.campaignHref} className="mt-0.5 inline-block text-[11px] font-bold text-slate-400 transition hover:text-violet-700">از همراهیِ «{r.campaignTitle}»</Link>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <GiftCodeChip code={r.orderCode} />
                    <span className="text-[10.5px] font-black text-slate-400">{toFa(r.amount)} تومان</span>
                  </div>
                </div>
                <Link href={`/payment/receipt?order=${encodeURIComponent(r.orderCode)}`} aria-label="مشاهده رسید" className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-violet-100 bg-violet-50 px-3 py-2 text-[11px] font-black text-violet-700 transition hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-100">
                  <ReceiptText className="h-4 w-4" /> رسید
                </Link>
              </article>
            ))}
          </div>
        </SectionShell>
      )}
    </div>
  );
}


type MyPayment = { orderCode: string; title: string; amount: number; status: string; method: string; entityKind?: string | null; entityLabel?: string | null; entityName?: string | null; entityHref?: string | null; createdAt: string };

const PAYMENT_STATUS_LABEL: Record<string, string> = {
  success: "پرداخت موفق",
  succeeded: "پرداخت موفق",
  paid: "پرداخت موفق",
  failed: "ناموفق",
  created: "در انتظار",
  pending: "در انتظار",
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

function PaymentsDashboardPanel() {
  const [payments, setPayments] = useState<MyPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [highlight, setHighlight] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/me/payments", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setPayments(d.payments ?? []);
        setLoading(false);
      })
      .catch(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  // دیپ‌لینک از «فعالیت اخیر»: ?payment=ORDER → همان ردیف را اسکرول و هایلایت کن، بعد پارامتر را پاک کن.
  useEffect(() => {
    const order = new URLSearchParams(window.location.search).get("payment");
    if (!order) return;
    setHighlight(order);
    const url = new URL(window.location.href);
    url.searchParams.delete("payment");
    window.history.replaceState(null, "", url.pathname + url.search);
  }, []);

  useEffect(() => {
    if (!highlight || loading) return;
    const el = document.getElementById(`payment-${highlight}`);
    if (el) el.scrollIntoView({ behavior: "auto", block: "center" });
    const t = setTimeout(() => setHighlight(null), 2600);
    return () => clearTimeout(t);
  }, [highlight, loading]);

  const successful = payments.filter((p) => isPaymentSuccess(p.status));
  const totalPaid = successful.reduce((s, p) => s + p.amount, 0);

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="مالی و رسیدها"
        title="پرداخت‌ها"
        subtitle="همه تراکنش‌ها و پرداخت‌های مرتبط با حمایت‌ها یا خریدهای تو در رواج اینجا دیده می‌شوند."
        icon={CreditCard}
      />
      <DashboardMetricCards
        items={[
          { label: "کل پرداخت‌ها", value: toFa(payments.length), detail: `${toFa(successful.length)} موفق`, icon: CreditCard, tone: "violet" },
          { label: "مبلغ پرداختی", value: toFa(totalPaid), detail: "تومان (پرداخت موفق)", icon: WalletCards, tone: "emerald" },
          { label: "ناموفق", value: toFa(payments.filter((p) => p.status === "failed").length), detail: "تراکنش ناموفق", icon: ShieldCheck, tone: "sky" },
        ]}
      />

      <SectionShell title="تراکنش‌های اخیر" subtitle="هر تراکنش با شماره پیگیری و وضعیت آن." action="" icon={CircleDollarSign}>
        {loading ? (
          <p className="text-center text-sm font-bold text-slate-400">در حال بارگذاری…</p>
        ) : payments.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm font-bold text-slate-400">هنوز پرداختی نداشته‌ای.</p>
        ) : (
          <div className="space-y-3">
            {payments.map((p) => {
              const tone = paymentTone(p.status);
              const toneCls = tone === "emerald" ? "border-emerald-100 text-emerald-600" : tone === "rose" ? "border-rose-100 text-rose-500" : "border-orange-100 text-orange-500";
              return (
                <div
                  key={p.orderCode}
                  id={`payment-${p.orderCode}`}
                  className={cn(
                    "group flex items-center gap-3 rounded-2xl border bg-white p-4 text-right shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md",
                    highlight === p.orderCode ? "border-violet-400 ring-2 ring-violet-300" : "border-slate-100",
                  )}
                >
                  <Link href={p.entityHref ?? `/payment/receipt?order=${encodeURIComponent(p.orderCode)}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl border bg-slate-50", toneCls)}><Coins className="h-5 w-5" /></span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-black text-slate-800 group-hover:text-violet-700">{p.title}</p>
                        <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-black", tone === "emerald" ? "bg-emerald-50 text-emerald-600" : tone === "rose" ? "bg-rose-50 text-rose-500" : "bg-orange-50 text-orange-500")}>{paymentStatusFa(p.status)}</span>
                      </div>
                      <p className="mt-1 text-[11px] font-bold text-slate-400">{toFa(p.amount)} تومان · {p.method} · پیگیری {p.orderCode}</p>
                    </div>
                  </Link>
                  <Link href={`/payment/receipt?order=${encodeURIComponent(p.orderCode)}`} aria-label="مشاهده رسید" className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-violet-100 bg-violet-50 px-3 py-2 text-[11px] font-black text-violet-700 transition hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-100">
                    <ReceiptText className="h-4 w-4" /> رسید
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </SectionShell>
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



// آواتارهای آماده از ماژول مشترک (تا هدر سایت هم همان آواتار را نشان دهد) — [[lib/avatars]]
// readyAvatars + ReadyAvatar از "@/lib/avatars" import می‌شوند.

function AccountSettingsField({
  label,
  value,
  icon: Icon,
  dir = "rtl",
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  dir?: "rtl" | "ltr";
}) {
  return (
    <label className="block text-right">
      <span className="mb-2 block text-xs font-black text-slate-600">{label}</span>
      <span className="flex h-[54px] items-center gap-3 rounded-[22px] border border-violet-100 bg-white px-4 shadow-[0_10px_28px_rgba(76,29,149,0.035)] transition focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
        <Icon className="h-5 w-5 shrink-0 text-violet-600" />
        <input
          dir={dir}
          defaultValue={value}
          className="h-full min-w-0 flex-1 bg-transparent text-sm font-extrabold text-slate-700 outline-none placeholder:text-slate-300"
        />
      </span>
    </label>
  );
}

function EditableField({
  label,
  value,
  onChange,
  icon: Icon,
  placeholder,
  dir = "rtl",
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  icon: LucideIcon;
  placeholder?: string;
  dir?: "rtl" | "ltr";
  type?: string;
}) {
  return (
    <label className="block text-right">
      <span className="mb-2 block text-xs font-black text-slate-600">{label}</span>
      <span className="flex h-[54px] items-center gap-3 rounded-[22px] border border-violet-100 bg-white px-4 shadow-[0_10px_28px_rgba(76,29,149,0.035)] transition focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
        <Icon className="h-5 w-5 shrink-0 text-violet-600" />
        <input
          dir={dir}
          type={type}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-sm font-extrabold text-slate-700 outline-none placeholder:text-slate-300"
        />
      </span>
    </label>
  );
}

function SettingsToggleRow({
  title,
  desc,
  checked,
  onChange,
  icon: Icon,
}: {
  title: string;
  desc: string;
  checked: boolean;
  onChange: () => void;
  icon: LucideIcon;
}) {
  return (
    <button
      type="button"
      onClick={onChange}
      className={cn(
        "group flex w-full items-center justify-between gap-4 rounded-[24px] border p-4 text-right transition-all duration-300 hover:-translate-y-0.5",
        checked
          ? "border-violet-100 bg-violet-50/80 shadow-[0_14px_34px_rgba(124,58,237,0.08)]"
          : "border-slate-100 bg-slate-50/80 hover:border-violet-100 hover:bg-white",
      )}
    >
      <span className="flex min-w-0 items-center gap-3">
        <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl transition", checked ? "bg-white text-violet-700" : "bg-white text-slate-400 group-hover:text-violet-700")}>
          <Icon className="h-5 w-5" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-black text-slate-800">{title}</span>
          <span className="mt-1 block text-xs font-semibold leading-6 text-slate-500">{desc}</span>
        </span>
      </span>
      <span className={cn("relative h-8 w-14 shrink-0 rounded-full p-1 transition", checked ? "bg-violet-600" : "bg-slate-200")}>
        <span className={cn("absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all duration-300", checked ? "right-7" : "right-1")} />
      </span>
    </button>
  );
}

// کراپرِ آواتار: تصویر را در یک ویوپورتِ دایره‌ایِ ثابت نشان می‌دهد؛ کاربر می‌کشد و زوم می‌کند
// تا قسمتِ دلخواه را انتخاب کند، سپس همان ناحیه روی canvas برش خورده و آپلود می‌شود.
function AvatarCropper({ file, busy, onCancel, onConfirm }: { file: File; busy: boolean; onCancel: () => void; onConfirm: (blob: Blob) => void }) {
  const VIEWPORT = 264;
  const OUTPUT = 320;
  const [src, setSrc] = useState("");
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrc(url);
    const im = document.createElement("img");
    im.onload = () => setNat({ w: im.naturalWidth, h: im.naturalHeight });
    im.src = url;
    return () => URL.revokeObjectURL(url);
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
    setOffset(clamp({ x: (VIEWPORT - dispW) / 2, y: (VIEWPORT - dispH) / 2 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nat, zoom]);

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    setOffset(clamp({ x: drag.current.ox + (e.clientX - drag.current.x), y: drag.current.oy + (e.clientY - drag.current.y) }));
  };
  const onUp = () => { drag.current = null; };

  async function confirm() {
    if (!nat || !src) return;
    const img = document.createElement("img");
    img.src = src;
    try { await img.decode(); } catch { /* ادامه */ }
    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT;
    canvas.height = OUTPUT;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, -offset.x / eff, -offset.y / eff, VIEWPORT / eff, VIEWPORT / eff, 0, 0, OUTPUT, OUTPUT);
    canvas.toBlob((blob) => { if (blob) onConfirm(blob); }, "image/jpeg", 0.9);
  }

  return (
    <div className="flex flex-col items-center">
      <div
        className="relative overflow-hidden rounded-full bg-slate-800 shadow-[0_18px_44px_rgba(15,23,42,0.18)] ring-4 ring-white"
        style={{ width: VIEWPORT, height: VIEWPORT, touchAction: "none", cursor: "grab" }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" draggable={false} className="absolute max-w-none select-none" style={{ left: offset.x, top: offset.y, width: dispW, height: dispH }} />
        ) : null}
        <div className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-black/10" />
      </div>
      <p className="mt-3 text-[11px] font-bold text-slate-500">تصویر را بکش تا قسمتِ دلخواه داخل دایره بیفتد.</p>
      <div className="mt-2 flex w-full max-w-[280px] items-center gap-2">
        <span className="text-xs font-black text-slate-400">−</span>
        <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="h-1.5 flex-1 cursor-pointer accent-violet-600" />
        <span className="text-xs font-black text-slate-400">+</span>
      </div>
      <div className="mt-4 flex w-full max-w-[280px] gap-2">
        <button type="button" disabled={busy} onClick={confirm} className="flex-1 rounded-2xl bg-violet-700 py-2.5 text-xs font-black text-white transition hover:bg-violet-800 disabled:opacity-60">
          {busy ? "در حال ذخیره…" : "برش و ذخیرهٔ آواتار"}
        </button>
        <button type="button" onClick={onCancel} className="rounded-2xl border border-violet-100 bg-white px-4 py-2.5 text-xs font-black text-slate-600 transition hover:bg-violet-50">انصراف</button>
      </div>
    </div>
  );
}

function AccountAvatarModal({
  selectedAvatarId,
  uploadedAvatar,
  name,
  showInitials,
  onToggleInitials,
  onSelectAvatar,
  onUploadCropped,
  onClose,
}: {
  selectedAvatarId: string;
  uploadedAvatar: string | null;
  name?: string | null;
  showInitials: boolean;
  onToggleInitials: (v: boolean) => void;
  onSelectAvatar: (id: string) => void;
  onUploadCropped: (blob: Blob) => Promise<void>;
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState<"ready" | "upload">("ready");
  const [cropFile, setCropFile] = useState<File | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [avatarError, setAvatarError] = useState("");
  const [uploadRule, setUploadRule] = useState<{ rule: UploadRule; onContinue: () => void } | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const baseSelected = selectedAvatarId.replace(/:i$/, "");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  function openUploadRule(rule: UploadRule, onContinue: () => void) {
    setUploadRule({
      rule,
      onContinue: () => {
        setUploadRule(null);
        window.setTimeout(onContinue, 0);
      },
    });
  }

  if (!mounted) {
    return null;
  }

  return createPortal(
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/35 px-3 py-4 backdrop-blur-sm" dir="rtl" role="dialog" aria-modal="true">
      <UploadRulesDialog rule={uploadRule?.rule ?? null} onClose={() => setUploadRule(null)} onContinue={() => uploadRule?.onContinue()} />
      <button type="button" className="absolute inset-0 cursor-default" onClick={onClose} aria-label="بستن انتخاب تصویر پروفایل" />

      <div className="dashboard-panel-enter relative max-h-[calc(100dvh-28px)] w-full max-w-[720px] overflow-hidden rounded-[32px] border border-violet-100 bg-white text-right shadow-[0_34px_110px_rgba(15,23,42,0.22)]">
        <div className="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-violet-100/90 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-8 h-52 w-52 rounded-full bg-amber-100/70 blur-3xl" />

        <div className="relative grid md:grid-cols-[220px_1fr]">
          <div className="hidden border-l border-violet-100/80 bg-gradient-to-b from-violet-50/95 to-white p-5 md:block">
            <div className="flex h-full min-h-[330px] flex-col justify-between rounded-[26px] border border-white/80 bg-white/70 p-4">
              <div>
                <span className="inline-flex rounded-full bg-white px-3 py-2 text-xs font-black text-violet-700 shadow-sm">پیش‌نمایش پروفایل</span>
                <UserAvatar avatar={uploadedAvatar ?? selectedAvatarId} name={name} className="mx-auto mt-7 h-28 w-28 rounded-[34px] text-3xl shadow-[0_24px_52px_rgba(124,58,237,0.25)]" imgClassName={uploadedAvatar ? "h-full w-full object-cover" : "h-full w-full object-contain p-3"} />
                <p className="mt-5 text-center text-sm font-black text-slate-800">{name?.trim() || "کاربر رواج"}</p>
                <p className="mt-1 text-center text-xs font-bold text-slate-500">پیش‌نمایش آواتار</p>
              </div>
              <div className="rounded-[22px] bg-violet-50 px-4 py-3 text-center text-xs font-bold leading-6 text-slate-500">
                تصویر انتخاب‌شده در هدر، پروفایل و حساب کاربری نمایش داده می‌شود.
              </div>
            </div>
          </div>

          <div className="relative p-4 sm:p-5">
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-xl font-black text-slate-950 sm:text-2xl">انتخاب تصویر پروفایل</h3>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">یکی از آواتارهای آماده را انتخاب کن یا تصویر خودت را بارگذاری کن.</p>
              </div>
              <button type="button" onClick={onClose} className="group grid h-10 w-10 place-items-center rounded-2xl bg-slate-50 text-slate-500 transition hover:bg-violet-50 hover:text-violet-700">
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
                  className={cn("rounded-[18px] px-4 py-3 text-xs font-black transition", activeTab === tab.id ? "bg-white text-violet-700 shadow-sm" : "text-slate-500 hover:text-violet-700")}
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
                    const value = grad && showInitials ? `${avatar.id}:i` : avatar.id;
                    const isSelected = !uploadedAvatar && baseSelected === avatar.id;
                    return (
                      <button
                        key={avatar.id}
                        type="button"
                        onClick={() => onSelectAvatar(value)}
                        className={cn(
                          "group relative flex min-h-[92px] flex-col items-center justify-center gap-2 rounded-[24px] border p-2 text-center transition-all duration-300 hover:-translate-y-0.5",
                          isSelected ? "border-violet-300 bg-violet-50 shadow-[0_16px_34px_rgba(124,58,237,0.10)]" : "border-violet-100 bg-white hover:border-violet-200",
                        )}
                      >
                        <UserAvatar avatar={value} name={name} className="h-11 w-11 rounded-2xl text-sm shadow-sm" imgClassName="h-full w-full object-contain p-1" />
                        <span className="text-[11px] font-black text-slate-600">{avatar.label}</span>
                      </button>
                    );
                  })}
                </div>
                <label className="mt-3 flex cursor-pointer items-start gap-2.5 rounded-2xl border border-violet-100 bg-violet-50/50 p-3">
                  <input type="checkbox" checked={showInitials} onChange={(e) => onToggleInitials(e.target.checked)} className="mt-0.5 h-4 w-4 cursor-pointer accent-violet-600" />
                  <span className="min-w-0">
                    <span className="block text-xs font-black text-slate-800">مخففِ نامم را روی آواتار نشان بده</span>
                    <span className="mt-0.5 block text-[11px] font-bold leading-5 text-slate-500">فقط روی آواتارهای رنگی اثر دارد؛ روی لوگوی رواج یا عکسِ آپلودی نمایش داده نمی‌شود.</span>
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
                    await onUploadCropped(blob);
                  } finally {
                    setUploadBusy(false);
                    setCropFile(null);
                  }
                }}
              />
            ) : (
              <>
                <button type="button" onClick={() => openUploadRule(MEDIA_UPLOAD_RULES.avatar, () => avatarInputRef.current?.click())} className="flex min-h-[220px] w-full cursor-pointer flex-col items-center justify-center rounded-[26px] border border-dashed border-violet-200 bg-violet-50/50 p-5 text-center transition hover:bg-violet-50">
                  <span className="grid h-16 w-16 place-items-center overflow-hidden rounded-[24px] bg-white text-violet-700 shadow-[0_18px_38px_rgba(124,58,237,0.10)]">
                    {uploadedAvatar ? <img src={uploadedAvatar} alt="پیش‌نمایش عکس پروفایل" className="h-full w-full object-cover" /> : <UploadCloud className="h-8 w-8" />}
                  </span>
                  <span className="mt-4 block text-sm font-black text-slate-800">برای انتخاب عکس کلیک کن</span>
                  <span className="mt-1 block text-xs font-bold leading-6 text-slate-500">PNG، JPG یا WEBP — بعد از انتخاب، قاب را تنظیم می‌کنی.</span>
                </button>
                <input ref={avatarInputRef} type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { const f = e.target.files?.[0]; const error = f ? validateUploadFile(f, MEDIA_UPLOAD_RULES.avatar) : ""; if (error) setAvatarError(error); else if (f) { setAvatarError(""); setCropFile(f); } e.target.value = ""; }} className="hidden" />
                {avatarError ? <p className="mt-2 rounded-2xl bg-rose-50 px-3 py-2 text-xs font-black text-rose-600 ring-1 ring-rose-100">{avatarError}</p> : null}
              </>
            )}

            <div className="mt-5 flex justify-end">
              <button type="button" onClick={onClose} className="rounded-2xl bg-violet-700 px-6 py-2.5 text-xs font-black text-white transition hover:bg-violet-800">
                تمام
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  , document.body);
}


function AccountDashboardPanel() {
  const { user, refresh } = useCurrentUser();
  const [form, setForm] = useState({ name: "", username: "", email: "", city: "", bio: "" });
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({
    productUpdates: true,
    weeklyDigest: true,
    launchStatus: true,
    emailAlerts: false,
    twoFactor: false,
    publicProfile: true,
  });
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [selectedAvatarId, setSelectedAvatarId] = useState(readyAvatars[0].id);
  const [uploadedAvatar, setUploadedAvatar] = useState<string | null>(null);
  const [device, setDevice] = useState("—");

  // مرورگر/سیستم‌عاملِ فعلی برای «خلاصه حساب» (سمت کلاینت تا hydration mismatch نشود)
  useEffect(() => {
    const ua = navigator.userAgent;
    const browser = /Edg/.test(ua) ? "Edge" : /Chrome/.test(ua) ? "Chrome" : /Firefox/.test(ua) ? "Firefox" : /Safari/.test(ua) ? "Safari" : "مرورگر";
    const os = /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "macOS" : /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Linux/.test(ua) ? "Linux" : "";
    setDevice(os ? `${browser} روی ${os}` : browser);
  }, []);

  useEffect(() => {
    if (!user) return;
    setForm({ name: user.name ?? "", username: user.username ?? "", email: user.email ?? "", city: user.city ?? "", bio: user.bio ?? "" });
    if (user.avatar) {
      const isUrl = user.avatar.startsWith("/") || user.avatar.startsWith("http") || user.avatar.startsWith("data:");
      if (isUrl) setUploadedAvatar(user.avatar);
      else if (avatarById(user.avatar)) { setSelectedAvatarId(user.avatar); setUploadedAvatar(null); }
    }
  }, [user]);

  // تنظیمات ذخیره‌شدهٔ کاربر را بارگذاری کن
  useEffect(() => {
    fetch("/api/me/notification-settings", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { if (d.settings) setSettings((prev) => ({ ...prev, ...d.settings })); })
      .catch(() => {});
  }, []);

  const userName = form.name.trim() || user?.name?.trim() || "—";
  const baseSelected = selectedAvatarId.replace(/:i$/, "");
  const showInitials = selectedAvatarId.endsWith(":i");
  const avatarName = form.name.trim() || user?.name || "";
  const toggle = (key: keyof typeof settings) =>
    setSettings((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      fetch("/api/me/notification-settings", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(next) }).catch(() => {});
      return next;
    });

  async function saveProfile(extra?: { avatar?: string }) {
    setSaving(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ...form, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) {
        const message = data.message || "ذخیره ناموفق بود.";
        showDashboardToast({ type: "error", title: "ذخیره پروفایل ناموفق بود", description: message });
        return;
      }
      showDashboardToast({ type: "success", title: "پروفایل ذخیره شد" });
      refresh();
    } catch {
      const message = "ذخیره ناموفق بود. اتصال را بررسی کن.";
      showDashboardToast({ type: "error", title: "ذخیره پروفایل ناموفق بود", description: message });
    } finally {
      setSaving(false);
    }
  }

  const handleSelectAvatar = (id: string) => {
    setSelectedAvatarId(id);
    setUploadedAvatar(null);
    void saveProfile({ avatar: id });
  };
  const handleToggleInitials = (v: boolean) => {
    const a = avatarById(baseSelected);
    if (!a || a.image) return; // فقط روی آواتارهای گرادینتی اثر دارد
    handleSelectAvatar(v ? `${baseSelected}:i` : baseSelected);
  };
  // آواتارِ کراپ‌شده را واقعاً آپلود و ذخیره می‌کند.
  const uploadCroppedAvatar = async (blob: Blob) => {
    const fd = new FormData();
    fd.append("file", new File([blob], "avatar.jpg", { type: "image/jpeg" }));
    fd.append("kind", "image");
    const up = await fetch("/api/upload", { method: "POST", body: fd, credentials: "include" });
    const upData = await up.json();
    if (!up.ok) {
      const message = upData.message ?? "آپلود ناموفق بود.";
      showDashboardToast({ type: "error", title: "آپلود آواتار ناموفق بود", description: message });
      return;
    }
    setUploadedAvatar(upData.url as string);
    await saveProfile({ avatar: upData.url as string });
  };

  const completion = user?.profileCompletion ?? 0;
  const isCreatorRole = user?.role === "maker" || user?.role === "both";
  const trustItems = [
    { title: "تکمیل پروفایل", description: "نام، نام‌کاربری، ایمیل، شهر، بیو و آواتار را کامل کن.", status: `${toFa(completion)}٪`, tone: (completion >= 80 ? "emerald" : completion >= 40 ? "violet" : "orange") as Tone, icon: User },
    { title: "موبایل", description: "شماره موبایل برای ورود و اعلان‌های مهم تأیید شده است.", status: "تأیید شده", tone: "emerald" as Tone, icon: CheckCircle2 },
    { title: "ایمیل", description: user?.email ? `ایمیل حساب: ${user.email}` : "برای رسیدها و بازیابی حساب، ایمیلت را ثبت کن.", status: user?.email ? "ثبت شده" : "اقدام لازم", tone: (user?.email ? "emerald" : "orange") as Tone, icon: Mail },
    { title: "احراز سازنده", description: "برای ساخت کمپین پولی و دریافت حمایت مالی لازم می‌شود.", status: isCreatorRole ? "فعال" : "شروع نشده", tone: (isCreatorRole ? "emerald" : "violet") as Tone, icon: ShieldCheck },
  ];

  const memberSince = user?.createdAt ? new Date(user.createdAt).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" }) : "—";
  const lastLogin = user?.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString("fa-IR", { dateStyle: "short", timeStyle: "short" }) : "—";
  const accountStats = [
    { label: "شناسه حساب", value: user ? `RVJ-${user.id.slice(-6).toUpperCase()}` : "—" },
    { label: "عضویت", value: memberSince },
    { label: "آخرین ورود", value: lastLogin },
    { label: "مرورگر فعال", value: device },
  ];

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="تنظیمات و اعتماد"
        title="حساب من"
        subtitle="اطلاعات پنل سازنده، امنیت حساب، اعلان‌ها و ترجیحات نمایش داشبوردت را از این بخش مدیریت کن."
        icon={Settings}
      />

      <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
        <div className="space-y-5">
          <SectionShell title="اطلاعات پروفایل" subtitle="این اطلاعات در حساب سازنده و بخش‌های عمومی نمایش داده می‌شود." icon={User}>
            <div className="space-y-5">
              <div className="flex flex-col items-center gap-4 rounded-[1.75rem] border border-violet-100 bg-white p-4 text-center sm:flex-row sm:items-center sm:justify-between sm:text-right">
                <div className="flex flex-col items-center gap-3 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => setAvatarModalOpen(true)}
                    className="group relative grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-[28px] text-lg shadow-[0_18px_38px_rgba(124,58,237,0.22)] transition hover:-translate-y-1"
                    aria-label="انتخاب تصویر پروفایل"
                  >
                    <UserAvatar avatar={uploadedAvatar ?? selectedAvatarId} name={avatarName} className="absolute inset-0 h-full w-full rounded-[28px] text-lg" imgClassName={uploadedAvatar ? "h-full w-full object-cover" : "h-full w-full object-contain p-2.5"} />
                    <span className="absolute bottom-1.5 left-1.5 z-10 grid h-7 w-7 place-items-center rounded-full bg-white/95 text-violet-700 shadow-lg transition group-hover:scale-110">
                      <Pencil className="h-3.5 w-3.5" />
                    </span>
                  </button>

                  <div>
                    <h3 className="text-lg font-black text-slate-950">{userName}</h3>
                    <p className="mt-1 text-xs font-bold text-slate-500" dir="ltr">{user?.maskedPhone ?? "—"}</p>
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
                <EditableField label="نام نمایشی" icon={User} value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} placeholder="نام و نام خانوادگی" />
                <EditableField label="نام کاربری" icon={AtSign} value={form.username} onChange={(v) => setForm((f) => ({ ...f, username: v }))} placeholder="username" dir="ltr" />
                <EditableField label="ایمیل" icon={Mail} value={form.email} onChange={(v) => setForm((f) => ({ ...f, email: v }))} placeholder="example@email.com" dir="ltr" type="email" />
                <AccountSettingsField label="شماره تماس" value={user?.maskedPhone ?? "—"} icon={Phone} dir="ltr" />
                <EditableField label="شهر" icon={Globe2} value={form.city} onChange={(v) => setForm((f) => ({ ...f, city: v }))} placeholder="مثلاً تهران" />
              </div>

              <label className="block text-right">
                <span className="mb-2 block text-sm font-black text-slate-700">معرفی کوتاه</span>
                <textarea
                  dir="rtl"
                  value={form.bio}
                  onChange={(event) => setForm((f) => ({ ...f, bio: event.target.value }))}
                  maxLength={400}
                  placeholder="چند جمله درباره خودت بنویس..."
                  className="min-h-[126px] w-full resize-none rounded-[24px] border border-violet-100 bg-white p-4 text-sm font-semibold leading-8 text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
                />
              </label>


              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => saveProfile()}
                  disabled={saving}
                  className="group relative min-h-[52px] flex-1 overflow-hidden rounded-[20px] bg-gradient-to-l from-violet-700 to-purple-500 text-sm font-black text-white shadow-[0_18px_38px_rgba(124,58,237,0.22)] transition hover:-translate-y-0.5 disabled:opacity-60"
                >
                  <span className="relative">{saving ? "در حال ذخیره..." : "ذخیره تغییرات"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (user) setForm({ name: user.name ?? "", username: user.username ?? "", email: user.email ?? "", city: user.city ?? "", bio: user.bio ?? "" });
                  }}
                  className="min-h-[52px] flex-1 rounded-[20px] border border-violet-100 bg-white text-sm font-black text-slate-600 transition hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-700"
                >
                  لغو تغییرات
                </button>
              </div>
            </div>
          </SectionShell>

          <SectionShell title="امنیت و احراز" subtitle="برای کمپین پولی، احراز کامل لازم می‌شود." icon={LockKeyhole}>
            <div className="space-y-3">
              <SettingsToggleRow title="تأیید دومرحله‌ای" desc="برای ورودهای حساس یک مرحله امنیتی اضافه کن." checked={settings.twoFactor} onChange={() => toggle("twoFactor")} icon={LockKeyhole} />
              <SettingsToggleRow title="هشدار ایمیلی" desc="برای ورود جدید، تغییر رمز و رسیدهای مالی ایمیل بگیر." checked={settings.emailAlerts} onChange={() => toggle("emailAlerts")} icon={Mail} />
              <SettingsToggleRow title="پروفایل عمومی" desc="نام، نشان‌ها و مشارکت‌های عمومی در پروفایل نمایش داده شود." checked={settings.publicProfile} onChange={() => toggle("publicProfile")} icon={User} />
            </div>
          </SectionShell>
        </div>

        <div className="space-y-5">
          <SectionShell title="خلاصه حساب" subtitle="اطلاعات کاربردی برای اعتماد و امنیت." icon={ShieldCheck}>
            <div className="space-y-3">
              {accountStats.map((item) => (
                <div key={item.label} className="rounded-3xl border border-violet-100 bg-white p-4">
                  <p className="text-xs font-bold text-slate-500">{item.label}</p>
                  <p className="mt-2 text-sm font-black leading-6 text-slate-950">{item.value}</p>
                </div>
              ))}
            </div>
          </SectionShell>

          <SectionShell title="اعلان‌ها" subtitle="انتخاب کن چه پیام‌هایی دریافت کنی." icon={Bell}>
            <div className="space-y-3">
              <SettingsToggleRow title="آپدیت محصول‌ها" desc="وقتی محصول‌های تو بازخورد یا تغییر وضعیت دارند." checked={settings.productUpdates} onChange={() => toggle("productUpdates")} icon={Box} />
              <SettingsToggleRow title="خلاصه هفتگی" desc="گزارش کوتاه از بازدید، رأی و گفت‌وگوها." checked={settings.weeklyDigest} onChange={() => toggle("weeklyDigest")} icon={CalendarRange} />
              <SettingsToggleRow title="وضعیت همراهی‌ها" desc="گزارش پیشرفت کمپین‌ها و پاداش‌ها." checked={settings.launchStatus} onChange={() => toggle("launchStatus")} icon={Heart} />
            </div>
          </SectionShell>

          <SectionShell title="وضعیت اعتماد" subtitle="مواردی که روی امکان ساخت کمپین، پرداخت و تعامل اثر دارند." icon={ShieldCheck}>
            <StatusList items={trustItems} />
          </SectionShell>
        </div>
      </section>

      {avatarModalOpen ? (
        <AccountAvatarModal
          selectedAvatarId={selectedAvatarId}
          uploadedAvatar={uploadedAvatar}
          name={avatarName}
          showInitials={showInitials}
          onToggleInitials={handleToggleInitials}
          onSelectAvatar={handleSelectAvatar}
          onUploadCropped={uploadCroppedAvatar}
          onClose={() => setAvatarModalOpen(false)}
        />
      ) : null}
    </div>
  );
}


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
  read: boolean;
  createdAt: string;
};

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

  const normalizeUnreadNotifications = (items: TopbarNotif[] = []) => items.filter((item) => !item.read);

  const publishNotificationSnapshot = (items: TopbarNotif[], count: number, force = false) => {
    const signature = `${count}:${items.map((item) => item.id).join(",")}`;
    if (!force && notifSignatureRef.current === signature) return;
    notifSignatureRef.current = signature;
    emitNotificationSync({ notifications: items, unread: count });
  };

  const loadNotifications = () => {
    return fetch("/api/me/notifications", { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        const items = normalizeUnreadNotifications(d.notifications ?? []);
        const count = d.unread ?? items.length;
        setNotifs(items);
        setUnread(count);
        publishNotificationSnapshot(items, count);
        return d;
      })
      .catch(() => null);
  };

  const notifyNotificationsChanged = (items = notifs, count = unread) => {
    publishNotificationSnapshot(items, count, true);
    window.dispatchEvent(new Event("ravaj:notifications-changed"));
  };

  useEffect(() => {
    let active = true;
    const load = () => {
      if (!active) return;
      loadNotifications();
    };
    load();
    window.addEventListener("ravaj:notifications-changed", load);
    const t = window.setInterval(load, 30000);
    return () => {
      active = false;
      window.removeEventListener("ravaj:notifications-changed", load);
      window.clearInterval(t);
    };
  }, []);

  const markAllRead = async () => {
    // همیشه درخواست mark-all را بفرست؛ چون ممکن است badge/لیست محلی قدیمی باشد.
    setUnread(0);
    setNotifs([]);
    publishNotificationSnapshot([], 0, true);

    try {
      const res = await fetch("/api/me/notifications?all=1", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        cache: "no-store",
        body: JSON.stringify({ all: true }),
      });
      if (!res.ok) throw new Error("mark_all_failed");
      const data = await res.json().catch(() => null);
      if (data) {
        const items = normalizeUnreadNotifications(data.notifications ?? []);
        const count = data.unread ?? items.length;
        setNotifs(items);
        setUnread(count);
        publishNotificationSnapshot(items, count, true);
      } else {
        setNotifs([]);
        setUnread(0);
        publishNotificationSnapshot([], 0, true);
      }
      window.dispatchEvent(new Event("ravaj:notifications-changed"));
    } catch {
      // UI را برنمی‌گردانیم؛ polling/بازخوانی بعدی وضعیت واقعی سرور را sync می‌کند.
      publishNotificationSnapshot([], 0, true);
    }
  };

  const openNotif = async (n: TopbarNotif) => {
    const nextNotifs = notifs.filter((x) => x.id !== n.id);
    const nextUnread = Math.max(0, unread - (n.read ? 0 : 1));
    setNotifs(nextNotifs);
    setUnread(nextUnread);
    publishNotificationSnapshot(nextNotifs, nextUnread, true);
    fetch("/api/me/notifications", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ ids: [n.id] }) })
      .then(() => notifyNotificationsChanged(nextNotifs, nextUnread))
      .catch(() => {});
    if (notificationViewKey(n) === "support") {
      navigateTo("support");
    } else if (n.entityType && n.entitySlug) {
      const prefix = n.entityType === "product" ? "/products/" : n.entityType === "need" ? "/needs/" : "/hamrahi/";
      const base = `${prefix}${encodeURIComponent(n.entitySlug)}`;
      window.location.href = n.discussionId ? `${base}?discussion=${encodeURIComponent(n.discussionId)}#discussions` : base;
    } else {
      navigateTo("messages");
    }
  };

  const dropdownBase =
    "ravaj-animate-dropdown-in fixed inset-x-3 top-[82px] z-[9991] max-h-[calc(100dvh-104px)] overflow-auto pointer-events-auto rounded-[24px] border border-violet-100 bg-white p-2 text-right shadow-[0_24px_70px_rgba(76,29,149,0.18)] sm:inset-x-auto sm:left-0 sm:top-[calc(100%+10px)]";

  const stopPanelEvent = (event: SyntheticEvent<HTMLElement>) => {
    event.stopPropagation();
    const nativeEvent = event.nativeEvent as Event & { stopImmediatePropagation?: () => void };
    nativeEvent.stopImmediatePropagation?.();
  };

  return (
    <header ref={topbarRootRef} className="sticky top-2 z-40 mx-auto w-full max-w-[1560px] px-2 sm:top-4 sm:px-5 md:px-6 xl:px-8">
      <div className="rounded-[24px] border border-violet-100/80 bg-white/92 p-2 shadow-[0_14px_46px_rgba(76,29,149,0.07)] backdrop-blur-xl sm:rounded-[30px] sm:p-3 sm:shadow-[0_18px_70px_rgba(76,29,149,0.08)]">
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
                  // فقط پنل را باز/بسته می‌کنیم؛ اعلان‌ها با دکمهٔ «خواندنِ همه» یا بازکردنِ
                  // خودِ اعلان خوانده می‌شوند تا کاربر کنترلِ خالی‌کردن را داشته باشد.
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
                    {unread > 0 ? (
                      <button
                        type="button"
                        onPointerDown={stopPanelEvent}
                        onMouseDown={stopPanelEvent}
                        onClick={(event) => {
                          event.preventDefault();
                          stopPanelEvent(event);
                          void markAllRead();
                        }}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-violet-200 bg-white px-2.5 py-1.5 text-[11px] font-black text-violet-700 transition hover:bg-violet-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        خواندنِ همه
                      </button>
                    ) : null}
                  </div>

                  {notifs.length === 0 ? (
                    <p className="rounded-[18px] border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs font-bold text-slate-400">
                      هنوز اعلانی نداری. وقتی کسی به گفت‌وگوهایت پاسخ دهد اینجا می‌بینی.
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

                  <button
                    type="button"
                    onClick={() => navigateTo("messages")}
                    className="mt-2 h-11 w-full cursor-pointer rounded-[18px] bg-violet-50 text-xs font-black text-violet-700 transition hover:bg-violet-100"
                  >
                    مشاهده گفت‌وگوهای من
                  </button>
                </div>
              ) : null}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPanel(openPanel === "profile" ? null : "profile")}
                className={cn(
                  "flex h-11 shrink-0 items-center gap-2 rounded-2xl border bg-slate-50 px-2 shadow-sm transition-all duration-300 hover:border-violet-200 hover:bg-white hover:shadow-[0_14px_30px_rgba(124,58,237,0.10)] sm:h-auto sm:gap-3 sm:rounded-[24px] sm:px-3 sm:py-2",
                  openPanel === "profile" ? "border-violet-200 bg-white ring-4 ring-violet-100" : "border-slate-100",
                )}
                aria-label="منوی پروفایل"
                aria-expanded={openPanel === "profile"}
              >
                <ChevronDown className={cn("hidden h-4 w-4 text-slate-400 transition-transform duration-300 sm:block", openPanel === "profile" && "rotate-180 text-violet-700")} />
                <div className="hidden text-right sm:block">
                  <p className="max-w-[128px] truncate text-sm font-extrabold text-slate-800 lg:max-w-none">سلام، {userName}</p>
                  <p className="text-xs font-medium text-slate-500">کاربر فعال</p>
                </div>
                <UserAvatar
                  avatar={user?.avatar}
                  name={userName}
                  className="h-9 w-9 rounded-2xl text-xs shadow-[0_10px_25px_rgba(124,58,237,0.18)] sm:h-10 sm:w-10 sm:text-sm"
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
                    { title: "حساب و تنظیمات", desc: "پروفایل، امنیت و اعلان‌ها", icon: Settings, view: "account" as DashboardView, tone: "violet" as Tone },
                    { title: "دعوت دوستان", desc: "لینک دعوت و پاداش معرفی", icon: Share2, view: "invite" as DashboardView, tone: "rose" as Tone },
                    { title: "پاداش‌ها", desc: "پاداش‌های قابل استفاده", icon: Gift, view: "rewards" as DashboardView, tone: "emerald" as Tone },
                  ].map((item) => (
                    <HeaderMenuRow key={item.title} item={item} onClick={() => navigateTo(item.view)} />
                  ))}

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
        <SidebarContent compact activeView={activeView} badges={badges} onViewChange={onViewChange} onClose={onClose} onLogoutClick={onLogoutClick} />
      </aside>
    </>
  );
}

function SidebarContent({
  compact = false,
  activeView,
  badges,
  onViewChange,
  onClose,
  onLogoutClick,
}: {
  compact?: boolean;
  activeView: DashboardView;
  badges: Record<string, number>;
  onViewChange: (view: DashboardView) => void;
  onClose?: () => void;
  onLogoutClick: () => void;
}) {
  const activeGroupId = getSidebarGroupId(activeView);
  const [openGroupId, setOpenGroupId] = useState<SidebarGroupId | null>(activeGroupId);

  function selectHome() {
    setOpenGroupId(null);
    onViewChange("for-me");
    onClose?.();
  }

  function selectDirect(item: NavItem) {
    setOpenGroupId(null);
    onViewChange(item.id);
    onClose?.();
  }

  function selectGroup(group: SidebarNavGroup) {
    setOpenGroupId(group.id);
    onViewChange(group.items[0].id);
  }

  function toggleGroup(group: SidebarNavGroup) {
    setOpenGroupId((current) => (current === group.id ? null : group.id));
  }

  function selectChild(item: NavItem) {
    setOpenGroupId(getSidebarGroupId(item.id));
    onViewChange(item.id);
    onClose?.();
  }

  return (
    <aside
      dir="rtl"
      className="flex h-full min-h-0 max-h-full w-full flex-col overflow-hidden rounded-[24px] border border-violet-100/80 bg-white/95 shadow-[0_24px_80px_rgba(76,29,149,0.10)] backdrop-blur-xl sm:rounded-[30px]"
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

          <SidebarHomeButton
            item={sidebarGrowthItem}
            active={activeView === "badges"}
            onSelect={() => selectDirect(sidebarGrowthItem)}
          />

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
    <Link href="/" className="flex items-center gap-3 px-1">
      <div className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-[20px] bg-violet-600 text-white shadow-[0_14px_34px_rgba(124,58,237,0.22)]">
        <Rocket className="h-6 w-6" strokeWidth={2.55} />
      </div>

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
        <SidebarActionTile
          icon={Settings}
          title="تنظیمات"
          active={activeView === "account"}
          onClick={onSelectSettings}
          tone="violet"
        />
        <SidebarActionTile
          icon={LifeBuoy}
          title="پشتیبانی"
          active={activeView === "support"}
          onClick={onSelectTickets}
          tone="lavender"
          badge={badges.support}
        />
        <SidebarActionTile
          icon={Share2}
          title="دعوت دوستان"
          active={activeView === "invite"}
          onClick={onSelectInvite}
          tone="orchid"
          badge={badges.invite}
        />
        <SidebarActionTile
          icon={LogOut}
          title="خروج"
          onClick={onLogoutClick}
          danger
        />
      </div>
    </div>
  );
}

type SidebarActionTone = "violet" | "lavender" | "orchid";

const sidebarActionTones: Record<
  SidebarActionTone,
  {
    baseText: string;
    hoverText: string;
    hoverBg: string;
    activeBg: string;
    iconBg: string;
    iconText: string;
    wave: string;
    corner: string;
    cornerSoft: string;
    dot: string;
  }
> = {
  violet: {
    baseText: "text-slate-500",
    hoverText: "hover:text-violet-700",
    hoverBg: "hover:bg-violet-50/75",
    activeBg: "is-active bg-violet-50/85 text-violet-700",
    iconBg: "bg-slate-100 group-hover:bg-violet-100/75 group-[.is-active]:bg-violet-100/75",
    iconText: "text-slate-600 group-hover:text-violet-600 group-[.is-active]:text-violet-600",
    wave:
      "bg-[linear-gradient(115deg,transparent_0%,transparent_38%,rgba(139,92,246,0)_43%,rgba(139,92,246,0.22)_49%,rgba(255,255,255,0.48)_52%,rgba(139,92,246,0.16)_56%,transparent_64%,transparent_100%)]",
    corner: "border-violet-400",
    cornerSoft: "before:border-violet-300",
    dot: "bg-violet-500",
  },
  lavender: {
    baseText: "text-slate-500",
    hoverText: "hover:text-violet-700",
    hoverBg: "hover:bg-violet-50/75",
    activeBg: "is-active bg-violet-50/85 text-violet-700",
    iconBg: "bg-slate-100 group-hover:bg-violet-100/75 group-[.is-active]:bg-violet-100/75",
    iconText: "text-slate-600 group-hover:text-violet-600 group-[.is-active]:text-violet-600",
    wave:
      "bg-[linear-gradient(115deg,transparent_0%,transparent_38%,rgba(139,92,246,0)_43%,rgba(139,92,246,0.22)_49%,rgba(255,255,255,0.48)_52%,rgba(139,92,246,0.16)_56%,transparent_64%,transparent_100%)]",
    corner: "border-violet-400",
    cornerSoft: "before:border-violet-300",
    dot: "bg-violet-500",
  },
  orchid: {
    baseText: "text-slate-500",
    hoverText: "hover:text-violet-700",
    hoverBg: "hover:bg-violet-50/75",
    activeBg: "is-active bg-violet-50/85 text-violet-700",
    iconBg: "bg-slate-100 group-hover:bg-violet-100/75 group-[.is-active]:bg-violet-100/75",
    iconText: "text-slate-600 group-hover:text-violet-600 group-[.is-active]:text-violet-600",
    wave:
      "bg-[linear-gradient(115deg,transparent_0%,transparent_38%,rgba(139,92,246,0)_43%,rgba(139,92,246,0.22)_49%,rgba(255,255,255,0.48)_52%,rgba(139,92,246,0.16)_56%,transparent_64%,transparent_100%)]",
    corner: "border-violet-400",
    cornerSoft: "before:border-violet-300",
    dot: "bg-violet-500",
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

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative flex h-[96px] w-full cursor-pointer flex-col items-start justify-between overflow-hidden rounded-[22px] border-0 bg-transparent p-3 text-right transition-all duration-300 ease-out",
        danger
          ? "text-rose-500 hover:-translate-y-0.5 hover:bg-rose-50/70 hover:text-rose-600 active:scale-[0.98]"
          : cn(current.baseText, current.hoverBg, current.hoverText, "hover:-translate-y-0.5 active:scale-[0.98]"),
        active && !danger && current.activeBg,
        active && danger && "is-active bg-rose-50/75 text-rose-600",
      )}
    >
      {badge ? (
        // هنگام فعال/هاورِ باکس، دایرهٔ اعلان با انیمیشن پایین‌تر و راست‌تر می‌رود
        // (به‌سمتِ مرکزِ باکس) تا حسِ زنده‌بودن بدهد.
        <span className="absolute left-2.5 top-2.5 z-20 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white shadow-[0_4px_12px_rgba(244,63,94,0.35)] transition-all duration-300 ease-out group-hover:translate-x-2.5 group-hover:translate-y-2.5 group-hover:scale-110 group-[.is-active]:translate-x-2.5 group-[.is-active]:translate-y-2.5 group-[.is-active]:scale-110">
          {toFa(badge)}
        </span>
      ) : null}
      <span
        className={cn(
          "pointer-events-none absolute inset-[-22px] z-0 bg-[length:230%_100%] bg-[position:130%_0] opacity-0 transition-opacity duration-300 group-hover:animate-[silverWave_1.65s_linear_infinite] group-hover:opacity-100 group-[.is-active]:animate-[silverWave_1.65s_linear_infinite] group-[.is-active]:opacity-100",
          danger
            ? "bg-[linear-gradient(115deg,transparent_0%,transparent_38%,rgba(244,63,94,0)_43%,rgba(244,63,94,0.22)_49%,rgba(255,255,255,0.44)_52%,rgba(244,63,94,0.18)_56%,transparent_64%,transparent_100%)]"
            : current.wave,
        )}
      />

      <span
        className={cn(
          "pointer-events-none absolute left-3 top-3 z-[3] h-4 w-4 rounded-tl-[8px] border-l-[3px] border-t-[3px] opacity-0 -translate-x-1.5 -translate-y-1.5 scale-75 rotate-[-12deg] transition-all duration-300 ease-out before:absolute before:inset-[-7px] before:rounded-tl-xl before:border-l before:border-t before:opacity-0 before:transition-all before:duration-300 group-hover:animate-[cornerQuiver_1.4s_ease-in-out_infinite] group-hover:translate-x-0 group-hover:translate-y-0 group-hover:scale-100 group-hover:rotate-0 group-hover:opacity-100 group-hover:before:scale-100 group-hover:before:opacity-30 group-[.is-active]:animate-[cornerQuiver_1.4s_ease-in-out_infinite] group-[.is-active]:translate-x-0 group-[.is-active]:translate-y-0 group-[.is-active]:scale-100 group-[.is-active]:rotate-0 group-[.is-active]:opacity-100 group-[.is-active]:before:scale-100 group-[.is-active]:before:opacity-30",
          danger
            ? "border-rose-400 before:border-rose-300"
            : cn(current.corner, current.cornerSoft),
        )}
      />

      <span
        className={cn(
          "pointer-events-none absolute bottom-3 left-3 z-[3] h-2 w-2 scale-25 rounded-full opacity-0 transition-all duration-300 ease-out group-hover:animate-[grayDotPulse_1.45s_ease-in-out_infinite] group-hover:scale-100 group-hover:opacity-100 group-[.is-active]:animate-[grayDotPulse_1.45s_ease-in-out_infinite] group-[.is-active]:scale-100 group-[.is-active]:opacity-100",
          danger ? "bg-rose-500" : current.dot,
        )}
      />

      <span
        className={cn(
          "relative z-10 grid h-[37px] w-[37px] place-items-center rounded-[15px] transition-all duration-300 ease-out group-hover:-translate-y-0.5 group-hover:scale-[1.07] group-hover:-rotate-3 group-hover:shadow-[0_10px_20px_rgba(124,58,237,0.10)] group-[.is-active]:-translate-y-0.5 group-[.is-active]:scale-[1.07] group-[.is-active]:-rotate-3 group-[.is-active]:shadow-[0_10px_20px_rgba(124,58,237,0.10)]",
          danger
            ? "bg-rose-50 text-rose-500 group-hover:bg-rose-100/80"
            : cn(current.iconBg, current.iconText),
        )}
      >
        <Icon className="h-5 w-5" strokeWidth={2.35} />
      </span>

      <span className="relative z-10 max-w-full text-[12px] font-black leading-[1.45] transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-[.is-active]:translate-y-0 group-[.is-active]:opacity-100">
        {title}
      </span>
    </button>
  );
}


function WelcomeHero({
  stats,
  todayCount,
}: {
  stats: Array<{ label: string; value: string; icon: LucideIcon; tone: Tone }>;
  todayCount: number | null;
}) {
  const { user } = useCurrentUser();
  const firstName = user?.name?.trim().split(" ")[0] || "رواجی";
  // متنِ نوار خوش‌آمد بر اساس تعدادِ واقعیِ «اتفاق‌های امروز» (از ابتدای امروزِ تهران).
  const todayMessage =
    todayCount == null
      ? "اینجا همه‌چیزِ مهم برای تو در یک نگاه جمع شده."
      : todayCount > 0
        ? `امروز ${toFa(todayCount)} اتفاق مهم در رواج داری. اینجا همه‌چیزِ مهم برای تو جمع شده.`
        : "امروز فعلاً اتفاق تازه‌ای نیست؛ هر خبری بشه، همین‌جا برات جمع می‌شه.";
  return (
    <section className="dashboard-card overflow-hidden p-4 sm:p-6 xl:p-8">
      <div className="grid items-center gap-6 xl:grid-cols-[340px_minmax(0,1fr)] xl:[direction:ltr] 2xl:grid-cols-[380px_minmax(0,1fr)]">
        <div className="relative mx-auto h-[210px] w-full max-w-[min(280px,calc(100vw-24px))] sm:h-[250px] sm:max-w-[320px] xl:mx-0 xl:h-[300px] xl:max-w-none 2xl:h-[330px]">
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
            {todayMessage}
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


function ActionNeededSection() {
  return (
    <SectionShell
      title="کارهای نیازمند اقدام"
      subtitle="کارهایی که بهتر است امروز انجام بدهی."
      action="مشاهده همه کارها"
      icon={CalendarCheck}
    >
      <div className="grid gap-3">
        {taskItems.map((item) => {
          const Icon = item.icon;
          const tone = toneClasses[item.tone];

          return (
            <article key={item.title} className="group grid gap-3 rounded-3xl border border-violet-100 bg-white p-3 transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_16px_34px_rgba(76,29,149,0.06)] md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center">
              <span className={cn("grid h-11 w-11 place-items-center rounded-2xl", tone.soft, tone.text)}>
                <Icon className="h-5 w-5 transition group-hover:scale-110" />
              </span>

              <div className="min-w-0 text-right">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-black text-slate-950">{item.title}</h3>
                  <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-black", item.priority === "فوری" ? "bg-orange-50 text-orange-700" : item.priority === "مهم" ? "bg-violet-50 text-violet-700" : "bg-slate-50 text-slate-500")}>
                    {item.priority}
                  </span>
                </div>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{item.description}</p>
              </div>

              <button className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-100 bg-white px-3 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-50">
                {item.action}
                <ArrowLeft className="h-4 w-4" />
              </button>
            </article>
          );
        })}
      </div>
    </SectionShell>
  );
}

function QuickActionsSection() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {quickActions.map((item) => {
        const Icon = item.icon;
        const tone = toneClasses[item.tone];

        return (
          <Link key={item.title} href={`/me?view=${item.view}`} onClick={(e) => { e.preventDefault(); goToDashboardView(item.view); }} className="group relative overflow-hidden rounded-3xl border border-violet-100 bg-white p-4 text-right shadow-[0_14px_34px_rgba(76,29,149,0.045)] transition hover:-translate-y-1 hover:border-violet-200">
            <span className={cn("mb-4 grid h-12 w-12 place-items-center rounded-2xl shadow-lg", tone.soft, tone.text, tone.glow)}>
              <Icon className="h-6 w-6 transition group-hover:rotate-6 group-hover:scale-110" />
            </span>
            <h3 className="text-base font-black text-slate-950">{item.title}</h3>
            <p className="mt-1 text-xs font-bold text-slate-500">{item.description}</p>
            <span className="mt-4 inline-flex items-center gap-2 text-xs font-black text-violet-700">
              شروع کن
              <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-1" />
            </span>
          </Link>
        );
      })}
    </div>
  );
}

function SummarySection() {
  return (
    <SectionShell title="خلاصه فعالیت‌های من" subtitle="وضعیت کلی فعالیت‌هایت در رواج." icon={LayoutGrid}>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((item) => {
          const Icon = item.icon;
          const tone = toneClasses[item.tone];

          return (
            <Link key={item.title} href={item.href} onClick={(event) => handleDashboardLinkClick(item.href, event)} className="group rounded-3xl border border-violet-100 bg-white p-4 text-right transition hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_16px_34px_rgba(76,29,149,0.06)]">
              <div className="mb-4 flex items-center justify-between">
                <span className={cn("grid h-11 w-11 place-items-center rounded-2xl", tone.soft, tone.text)}>
                  <Icon className="h-5 w-5" />
                </span>
                <ArrowLeft className="h-4 w-4 text-slate-300 transition group-hover:-translate-x-1 group-hover:text-violet-700" />
              </div>
              <p className="text-sm font-black text-slate-950">{item.title}</p>
              <p className={cn("mt-2 text-2xl font-black", tone.text)}>{item.value}</p>
              <p className="mt-1 text-xs font-bold text-slate-500">{item.detail}</p>
            </Link>
          );
        })}
      </div>
    </SectionShell>
  );
}

function RightRail() {
  return (
    <aside className="space-y-5">
      <ProfileProgress />
      <MiniShortcuts />
      <RewardsNear />
      <PaymentsMini />
      <SupportBox />
    </aside>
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


function MiniShortcuts() {
  return (
    <div className="dashboard-card p-4">
      <h3 className="mb-3 text-sm font-black text-slate-950">میانبرها</h3>
      <div className="grid gap-2">
        {quickActions.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.title} href={`/me?view=${item.view}`} onClick={(e) => { e.preventDefault(); goToDashboardView(item.view); }} className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white px-3 py-2.5 text-xs font-black text-slate-600 transition hover:bg-violet-50 hover:text-violet-700">
              <span>{item.title}</span>
              <Icon className="h-4 w-4" />
            </Link>
          );
        })}
      </div>
      <Link href="/me?view=actions" className="mt-3 inline-flex text-xs font-black text-violet-700">
        مشاهده همه میانبرها
      </Link>
    </div>
  );
}

function RewardsNear() {
  return (
    <div className="dashboard-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-black text-slate-950">پاداش‌های نزدیک</h3>
        <Gift className="h-5 w-5 text-slate-400" />
      </div>
      <div className="space-y-2">
        <RewardLine title="۳ ماه استفاده رایگان" subtitle="کمپین ابزار مدیریت سفارش" badge="۵ روز دیگر" />
        <RewardLine title="کد تخفیف ۳۰٪" subtitle="کمپین اپلیکیشن فروشگاهی" badge="۱۲ روز دیگر" />
      </div>
    </div>
  );
}

function RewardLine({ title, subtitle, badge }: { title: string; subtitle: string; badge: string }) {
  return (
    <div className="rounded-2xl border border-violet-100 bg-violet-50/45 p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-black text-slate-950">{title}</p>
        <span className="rounded-full bg-orange-50 px-2 py-1 text-[10px] font-black text-orange-700">{badge}</span>
      </div>
      <p className="mt-1 text-[11px] font-bold text-slate-500">{subtitle}</p>
    </div>
  );
}

function PaymentsMini() {
  return (
    <div className="dashboard-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-black text-slate-950">پرداخت‌های اخیر</h3>
        <WalletCards className="h-5 w-5 text-slate-400" />
      </div>
      <div className="space-y-2">
        {recentPayments.map((item) => (
          <div key={item.title} className="flex items-center justify-between rounded-2xl bg-slate-50 px-3 py-2">
            <div>
              <p className="text-[11px] font-black text-slate-700">{item.title}</p>
              <p className="mt-1 text-[10px] text-slate-400">{item.time}</p>
            </div>
            <span className="text-[11px] font-black text-slate-700">{item.amount}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SupportBox() {
  return (
    <div className="dashboard-card p-4">
      <div className="mb-3 flex items-center gap-2">
        <HelpCircle className="h-5 w-5 text-slate-400" />
        <h3 className="text-sm font-black text-slate-950">پشتیبانی و راهنما</h3>
      </div>
      <p className="text-xs leading-6 text-slate-500">سوالی داری؟ ما راهنمایی‌ات می‌کنیم.</p>
      <div className="mt-3 grid gap-2">
        <button className="rounded-2xl border border-violet-100 px-3 py-2 text-xs font-black text-violet-700 hover:bg-violet-50">
          تماس با پشتیبانی
        </button>
        <button className="rounded-2xl border border-violet-100 px-3 py-2 text-xs font-black text-violet-700 hover:bg-violet-50">
          مرکز راهنما
        </button>
      </div>
    </div>
  );
}

function ImportantEvents() {
  return (
    <SectionShell title="اتفاق‌های مهم" subtitle="آخرین پیام‌ها، آپدیت‌ها و تغییر وضعیت‌ها." action="مشاهده همه" icon={Bell}>
      <div className="space-y-3">
        {timelineItems.map((item, index) => {
          const Icon = item.icon;
          const tone = toneClasses[item.tone];

          return (
            <article key={item.title} className="group flex gap-3 rounded-3xl border border-violet-100 bg-white p-3 text-right transition hover:bg-violet-50/35">
              <div className="flex flex-col items-center">
                <span className={cn("grid h-10 w-10 place-items-center rounded-2xl", tone.soft, tone.text)}>
                  <Icon className="h-5 w-5" />
                </span>
                {index !== timelineItems.length - 1 ? <span className="mt-2 h-full w-px bg-violet-100" /> : null}
              </div>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-black text-slate-950">{item.title}</h3>
                  <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-black", tone.soft, tone.text)}>{item.tag}</span>
                </div>
                <p className="text-xs font-bold leading-6 text-slate-500">{item.description}</p>
                <p className="mt-2 text-[11px] font-bold text-slate-400">{item.time}</p>
              </div>
            </article>
          );
        })}
      </div>
    </SectionShell>
  );
}

function ActiveSupports() {
  return (
    <SectionShell title="حمایت‌های فعال و پاداش‌ها" subtitle="کمپین‌هایی که حمایت کرده‌ای و باید پیگیری شوند." action="پیگیری همه حمایت‌ها" icon={Heart}>
      <div className="grid gap-3 sm:grid-cols-2">
        {supportCards.map((item) => (
          <SmallTrackingCard key={item.title} item={item} button="مشاهده جزئیات" />
        ))}
        <div className="rounded-3xl border border-violet-100 bg-white p-4 text-center">
          <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-violet-50 text-violet-700">
            <Gift className="h-6 w-6" />
          </span>
          <p className="text-sm font-black text-slate-950">کد تخفیف شما آماده است!</p>
          <p className="mt-2 text-xs leading-6 text-slate-500">کد تخفیف ۳۰٪ برای اپلیکیشن فروشگاهی آماده استفاده است.</p>
          <button className="mt-4 w-full rounded-2xl border border-violet-200 bg-white px-4 py-2 text-xs font-black text-violet-700 hover:bg-violet-50">
            استفاده از کد
          </button>
        </div>
      </div>
    </SectionShell>
  );
}

function FollowedItems() {
  return (
    <SectionShell title="دنبال‌شده‌ها و ذخیره‌شده‌های مهم" subtitle="آیتم‌هایی که تغییر یا آپدیت جدید دارند." action="مشاهده همه" icon={Bookmark}>
      <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-3">
        {followedCards.map((item) => (
          <SmallTrackingCard key={item.title} item={item} button="جزئیات" />
        ))}
      </div>
    </SectionShell>
  );
}

function RecentMessages() {
  return (
    <SectionShell title="گفت‌وگوهای اخیر" subtitle="آخرین پیام‌هایی که بهتر است پیگیری شوند." action="رفتن به پیام‌ها" icon={MessageCircle}>
      <div className="space-y-3">
        {messages.map((item) => {
          const tone = toneClasses[item.tone];

          return (
            <article key={item.name} className="grid gap-3 rounded-3xl border border-violet-100 bg-white p-3 text-right transition hover:bg-violet-50/35 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
              <span className={cn("grid h-10 w-10 place-items-center rounded-full text-xs font-black", tone.soft, tone.text)}>
                {item.name.slice(0, 1)}
              </span>
              <div>
                <p className="text-sm font-black text-slate-950">{item.name}</p>
                <p className="mt-1 text-xs font-bold text-slate-500">{item.subject}</p>
              </div>
              <button className="rounded-2xl border border-violet-100 px-3 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-50">
                {item.status}
              </button>
            </article>
          );
        })}
      </div>
    </SectionShell>
  );
}

function SuggestionsSection() {
  return (
    <SectionShell title="پیشنهاد شده برای تو" subtitle="براساس علاقه‌مندی‌ها و فعالیت‌های اخیرت." action="مشاهده بیشتر" icon={Compass}>
      <div className="grid gap-3 sm:grid-cols-3">
        {suggestedCards.map((item) => (
          <SmallTrackingCard key={item.title} item={item} button="مشاهده" />
        ))}
      </div>
    </SectionShell>
  );
}

function CreatorCenterPreview() {
  return (
    <SectionShell title="مرکز سازنده" subtitle="وضعیت محصول‌ها، ایده‌ها و کمپین‌هایی که ساخته‌ای." action="ورود به مرکز سازنده" icon={PackageCheck}>
      <div className="grid gap-3 sm:grid-cols-3">
        <MiniMetric label="محصول در انتظار تأیید" value="۱" />
        <MiniMetric label="پیام‌های بدون پاسخ" value="۲" />
        <MiniMetric label="کمپین نیاز به آپدیت" value="۱" />
      </div>

      <div className="mt-4 rounded-3xl border border-orange-100 bg-orange-50/65 p-4 text-right">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white text-orange-600">
            <Lightbulb className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-black text-slate-950">هوشمندانه: ۱۸ نفر اطلاعات بیشتری خواسته‌اند.</p>
            <p className="mt-1 text-xs leading-6 text-slate-600">لینک مشاهده محصول و راه ارتباط را کامل‌تر کن.</p>
          </div>
        </div>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <button className="flex-1 rounded-2xl bg-violet-700 px-4 py-2 text-xs font-black text-white transition hover:bg-violet-800">
            بهبود اطلاعات
          </button>
          <button className="flex-1 rounded-2xl border border-orange-200 bg-white px-4 py-2 text-xs font-black text-orange-700 transition hover:bg-orange-50">
            مشاهده بازخوردها
          </button>
        </div>
      </div>
    </SectionShell>
  );
}

function ScoreAndBadges() {
  return (
    <SectionShell title="امتیازها و نشان‌ها" subtitle="مأموریت‌ها و فعالیت‌های امتیازدار." icon={Star}>
      <div className="grid gap-3 sm:grid-cols-[0.9fr_1.1fr]">
        <div className="rounded-3xl border border-violet-100 bg-white p-4">
          <p className="text-xs font-bold text-slate-500">امتیاز کل</p>
          <p className="mt-1 text-3xl font-black text-violet-700">۲,۴۸۰</p>
          <p className="mt-2 text-xs font-bold text-slate-500">۲ مأموریت باقی‌مانده</p>
          <div className="mt-4 h-2 rounded-full bg-violet-100">
            <div className="h-2 w-[68%] rounded-full bg-violet-700" />
          </div>
        </div>
        <div className="rounded-3xl border border-violet-100 bg-white p-4">
          <p className="mb-3 text-sm font-black text-slate-950">نشان‌های اخیر</p>
          <div className="flex flex-wrap gap-3">
            {["حامی فعال", "بازخورد طلایی", "سازنده دقیق"].map((badge, index) => (
              <span key={badge} className="flex items-center gap-2 rounded-2xl bg-violet-50 px-3 py-2 text-xs font-black text-violet-700">
                {index === 0 ? <Award className="h-4 w-4" /> : index === 1 ? <Star className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                {badge}
              </span>
            ))}
          </div>
          <p className="mt-4 text-xs leading-6 text-slate-500">اگر امروز به یک نیاز رأی بدهی، زنجیره فعالیتت به ۱۵ روز می‌رسد.</p>
        </div>
      </div>
    </SectionShell>
  );
}

function RecentPayments() {
  return (
    <SectionShell title="پرداخت‌ها و رسیدهای اخیر" subtitle="آخرین تراکنش‌ها و رسیدهای قابل پیگیری." action="مشاهده پرداخت‌ها" icon={CircleDollarSign}>
      <div className="space-y-3">
        {recentPayments.map((item) => (
          <article key={item.title} className="grid gap-3 rounded-3xl border border-violet-100 bg-white p-3 text-right sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-700">
              <Coins className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-black text-slate-950">{item.title}</p>
              <p className="mt-1 text-xs font-bold text-slate-500">{item.time}</p>
            </div>
            <span className="text-sm font-black text-slate-700">{item.amount}</span>
          </article>
        ))}
      </div>
    </SectionShell>
  );
}

function SmallTrackingCard({ item, button }: { item: SmallCard; button: string }) {
  const Icon = item.icon;
  const tone = toneClasses[item.tone];

  return (
    <article className="group rounded-3xl border border-violet-100 bg-white p-4 text-right transition hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_16px_34px_rgba(76,29,149,0.06)]">
      <span className={cn("mb-4 grid h-12 w-12 place-items-center rounded-2xl", tone.soft, tone.text)}>
        <Icon className="h-6 w-6 transition group-hover:scale-110" />
      </span>
      <p className="text-sm font-black text-slate-950">{item.title}</p>
      <p className="mt-1 text-xs font-bold text-slate-500">{item.subtitle}</p>
      <p className={cn("mt-3 text-xs font-black", tone.text)}>{item.meta}</p>
      <button className="mt-4 w-full rounded-2xl border border-violet-100 px-3 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-50">
        {button}
      </button>
    </article>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-3xl border border-violet-100 bg-white p-4 text-center">
      <p className="text-2xl font-black text-violet-700">{value}</p>
      <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{label}</p>
    </div>
  );
}

function SectionShell({
  title,
  subtitle,
  action,
  icon: Icon,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section className="dashboard-card p-4 sm:p-5">
      <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="flex items-start gap-3 text-right">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
            <Icon className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-black text-slate-950">{title}</h2>
            {subtitle ? <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{subtitle}</p> : null}
          </div>
        </div>
        {action ? (
          <button className="inline-flex cursor-pointer items-center gap-2 self-start rounded-2xl px-3 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-50">
            {action}
            <ArrowLeft className="h-4 w-4" />
          </button>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function DashboardFooter() {
  return null;
}
