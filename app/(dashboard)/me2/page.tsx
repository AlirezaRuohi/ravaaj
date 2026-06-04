"use client";

/**
 * Ravaj - داشبورد تک‌صفحه‌ای «برای من» با تب‌های داخلی
 * مسیر پیشنهادی در Next.js App Router:
 * app/(dashboard)/me/page.tsx
 *
 * مسیر تصویر بنر:
 * public/images/dashboard/cheerful-purple-mascot.png
 *
 * وابستگی‌ها:
 * - next/image
 * - next/link
 * - lucide-react
 * - Tailwind CSS
 */

import Image from "next/image";
import Link from "next/link";
import { type ChangeEvent, type ReactNode, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  Award,
  Bell,
  Bookmark,
  Box,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  ClipboardList,
  Coins,
  Copy,
  CreditCard,
  Gift,
  Heart,
  HelpCircle,
  Home,
  Inbox,
  LayoutGrid,
  Lightbulb,
  LifeBuoy,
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
  Send,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Ticket,
  TrendingUp,
  User,
  Users,
  WalletCards,
  X,
  type LucideIcon,
} from "lucide-react";

type Tone = "violet" | "emerald" | "sky" | "orange" | "rose" | "slate";

type DashboardView =
  | "for-me"
  | "today-tasks"
  | "notifications"
  | "needs"
  | "saved"
  | "followed"
  | "messages"
  | "supports"
  | "ravaj-credit"
  | "ravaj-credit-deposit"
  | "rewards"
  | "payments"
  | "refunds"
  | "creator-overview"
  | "products"
  | "campaigns"
  | "creator-campaigns"
  | "creator-messages"
  | "creator-analytics"
  | "creator-settlement"
  | "creator-verification"
  | "support"
  | "trust-report"
  | "payment-rules"
  | "help-center"
  | "account"
  | "interests"
  | "security"
  | "notification-settings"
  | "invite"
  | "badges";

type NavItem = {
  id: DashboardView;
  title: string;
  icon: LucideIcon;
  badge?: string;
};

type SidebarGroupId = "overview" | "activity" | "finance" | "creator" | "trust" | "account";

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

const MASCOT_IMAGE_SRC = "/images/dashboard/cheerful-purple-mascot.webp";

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

const sidebarGroups: SidebarNavGroup[] = [
  {
    id: "overview",
    title: "نمای کلی",
    icon: Home,
    badge: "۴",
    items: [
      { id: "for-me", title: "خلاصه امروز", icon: Sparkles },
      { id: "today-tasks", title: "کارهای من", icon: CalendarCheck, badge: "۳" },
      { id: "notifications", title: "اعلان‌ها", icon: Bell, badge: "۴" },
    ],
  },
  {
    id: "activity",
    title: "فعالیت‌های من",
    icon: Inbox,
    badge: "۲",
    items: [
      { id: "needs", title: "نیازهای من", icon: ClipboardList },
      { id: "saved", title: "ذخیره‌شده‌ها", icon: Bookmark },
      { id: "followed", title: "دنبال‌شده‌ها", icon: Star },
      { id: "messages", title: "گفت‌وگوهای من", icon: MessageCircle, badge: "۲" },
    ],
  },
  {
    id: "finance",
    title: "خرید و مالی",
    icon: WalletCards,
    badge: "۱",
    items: [
      { id: "supports", title: "خریدها و حمایت‌ها", icon: Heart },
      { id: "ravaj-credit", title: "کیف پول / اعتبار رواج", icon: WalletCards },
      { id: "ravaj-credit-deposit", title: "واریز اعتبار", icon: Plus },
      { id: "rewards", title: "پاداش‌های من", icon: Gift, badge: "۱" },
      { id: "payments", title: "تراکنش‌ها و رسیدها", icon: CreditCard },
      { id: "refunds", title: "بازگشت وجه", icon: ShieldCheck },
    ],
  },
  {
    id: "creator",
    title: "مرکز سازنده",
    icon: LayoutGrid,
    badge: "نیازمند اقدام",
    items: [
      { id: "creator-overview", title: "نمای کلی سازنده", icon: LayoutGrid },
      { id: "products", title: "محصولات من", icon: Box },
      { id: "campaigns", title: "ایده‌ها و پروتوتایپ‌ها", icon: Lightbulb },
      { id: "creator-campaigns", title: "کمپین‌های من", icon: Heart, badge: "۱" },
      { id: "creator-messages", title: "پیام‌های سازنده", icon: Inbox, badge: "۲" },
      { id: "creator-analytics", title: "آمار ساده", icon: TrendingUp },
      { id: "creator-settlement", title: "درآمد و تسویه", icon: Coins },
      { id: "creator-verification", title: "احراز هویت", icon: ShieldCheck, badge: "ناقص" },
    ],
  },
  {
    id: "trust",
    title: "پشتیبانی و اعتماد",
    icon: LifeBuoy,
    items: [
      { id: "support", title: "تیکت‌ها", icon: Ticket },
      { id: "trust-report", title: "گزارش تخلف", icon: ShieldCheck },
      { id: "payment-rules", title: "قوانین پرداخت", icon: ClipboardList },
      { id: "help-center", title: "راهنما", icon: HelpCircle },
    ],
  },
  {
    id: "account",
    title: "حساب کاربری",
    icon: User,
    items: [
      { id: "account", title: "پروفایل", icon: User },
      { id: "interests", title: "علاقه‌مندی‌ها", icon: Heart },
      { id: "security", title: "امنیت", icon: LockKeyhole },
      { id: "notification-settings", title: "تنظیمات اعلان‌ها", icon: Settings },
    ],
  },
];


function getSidebarGroupId(view: DashboardView): SidebarGroupId | null {
  const group = sidebarGroups.find((item) => item.items.some((child) => child.id === view));
  return group?.id ?? null;
}

const quickActions = [
  { title: "ثبت محصول", description: "محصول جدید ثبت کن", icon: Box, tone: "emerald" as Tone, href: "/me/products/new" },
  { title: "ثبت نیاز", description: "نیاز جدید ثبت کن", icon: ClipboardList, tone: "sky" as Tone, href: "/me/needs/new" },
  { title: "ثبت ایده / پروتوتایپ", description: "ایده را برای اعتبارسنجی آماده کن", icon: Lightbulb, tone: "orange" as Tone, href: "/me/ideas/new" },
  { title: "ساخت کمپین حمایت اولیه", description: "بعد از بررسی و احراز فعال می‌شود", icon: Heart, tone: "violet" as Tone, href: "/me/campaigns/new" },
];

const headerWalletSummary = {
  balance: "۲,۴۵۰,۰۰۰ تومان",
  availableLabel: "موجودی قابل استفاده",
  pendingRefund: "۴۵۰,۰۰۰ تومان در انتظار بازگشت",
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
    description: "برای نمایش بهتر، قیمت و روش خرید را کامل کنید.",
    action: "تکمیل اطلاعات",
    icon: ClipboardList,
    tone: "violet",
    priority: "مهم",
  },
];

const summaryCards: SummaryCard[] = [
  { title: "محصولات من", value: "۲", detail: "۱ در انتظار تأیید", icon: Box, tone: "violet", href: "/me/products" },
  { title: "نیازهای من", value: "۳", detail: "۱ نیاز داغ شده", icon: ClipboardList, tone: "sky", href: "/me/needs" },
  { title: "ایده‌ها و همراهی‌های من", value: "۲", detail: "۱ کمپین فعال", icon: Lightbulb, tone: "orange", href: "/me/campaigns" },
  { title: "حمایت‌های من", value: "۴", detail: "۱ پاداش آماده", icon: Heart, tone: "rose", href: "/me/supports" },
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
          <Sparkles className="h-16 w-16" />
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
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const todayStats = useMemo(
    () => [
      { label: "پیام جدید", value: "۲", icon: MessageCircle, tone: "violet" as Tone },
      { label: "پاداش آماده", value: "۱", icon: Gift, tone: "emerald" as Tone },
      { label: "آپدیت جدید", value: "۳", icon: Bell, tone: "sky" as Tone },
      { label: "نیازمند اقدام", value: "۱", icon: Target, tone: "orange" as Tone },
    ],
    [],
  );

  const handleViewChange = (view: DashboardView) => {
    setActiveView(view);
    setMobileNavOpen(false);
  };

  return (
    <main dir="rtl" className="min-h-screen overflow-x-hidden bg-[#fbf9ff] text-slate-950 [&_button:not(:disabled)]:cursor-pointer [font-family:var(--font-vazirmatn),var(--font-iransans),Tahoma,sans-serif]">
      <DashboardSidebar activeView={activeView} onViewChange={handleViewChange} onLogoutClick={() => setLogoutModalOpen(true)} />
      <MobileDrawer
        open={mobileNavOpen}
        activeView={activeView}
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
          <DashboardTabContent activeView={activeView} todayStats={todayStats} onViewChange={handleViewChange} />
        </div>
      </div>

      <LogoutConfirmModal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        onConfirm={() => {
          console.log("خروج از حساب تأیید شد");
          setLogoutModalOpen(false);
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
          animation: dashboardPanelEnter 0.28s cubic-bezier(0.2, 0.8, 0.2, 1) both;
        }

        @keyframes dashboardPanelEnter {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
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

        .ravaj-sidebar-scroll {
          scrollbar-gutter: stable;
          scrollbar-width: thin;
          scrollbar-color: rgba(124, 58, 237, 0.22) transparent;
          overscroll-behavior: contain;
        }

        .ravaj-sidebar-scroll::-webkit-scrollbar {
          width: 6px;
        }

        .ravaj-sidebar-scroll::-webkit-scrollbar-track {
          background: transparent;
        }

        .ravaj-sidebar-scroll::-webkit-scrollbar-thumb {
          background: rgba(124, 58, 237, 0.18);
          border-radius: 999px;
        }

        .ravaj-sidebar-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(124, 58, 237, 0.32);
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
  onViewChange,
}: {
  activeView: DashboardView;
  todayStats: Array<{ label: string; value: string; icon: LucideIcon; tone: Tone }>;
  onViewChange: (view: DashboardView) => void;
}) {
  switch (activeView) {
    case "today-tasks":
      return <TodayTasksDashboardPanel />;
    case "notifications":
      return <NotificationsDashboardPanel />;
    case "needs":
      return <NeedsDashboardPanel />;
    case "saved":
      return <SavedDashboardPanel />;
    case "followed":
      return <FollowedDashboardPanel />;
    case "messages":
      return <MessagesDashboardPanel />;
    case "supports":
      return <SupportsDashboardPanel />;
    case "ravaj-credit":
      return <RavajCreditDashboardPanel onDeposit={() => onViewChange("ravaj-credit-deposit")} />;
    case "ravaj-credit-deposit":
      return <WalletDepositPagePanel onBack={() => onViewChange("ravaj-credit")} onGoPayments={() => onViewChange("payments")} />;
    case "rewards":
      return <RewardsDashboardPanel />;
    case "payments":
      return <PaymentsDashboardPanel />;
    case "refunds":
      return <RefundsDashboardPanel />;
    case "creator-overview":
      return <CreatorOverviewDashboardPanel />;
    case "products":
      return <ProductsDashboardPanel />;
    case "campaigns":
      return <CampaignsDashboardPanel />;
    case "creator-campaigns":
      return <CreatorCampaignsDashboardPanel />;
    case "creator-messages":
      return <CreatorMessagesDashboardPanel />;
    case "creator-analytics":
      return <CreatorAnalyticsDashboardPanel />;
    case "creator-settlement":
      return <CreatorSettlementDashboardPanel />;
    case "creator-verification":
      return <CreatorVerificationDashboardPanel />;
    case "support":
      return <SupportDashboardPanel />;
    case "trust-report":
      return <TrustReportDashboardPanel />;
    case "payment-rules":
      return <PaymentRulesDashboardPanel />;
    case "help-center":
      return <HelpCenterDashboardPanel />;
    case "invite":
      return <InviteFriendsDashboardPanel />;
    case "badges":
      return <BadgesDashboardPanel />;
    case "account":
      return <AccountDashboardPanel />;
    case "interests":
      return <InterestsDashboardPanel />;
    case "security":
      return <SecurityDashboardPanel />;
    case "notification-settings":
      return <NotificationSettingsDashboardPanel />;
    case "for-me":
    default:
      return <ForMeDashboardPanel todayStats={todayStats} />;
  }
}

function ForMeDashboardPanel({
  todayStats,
}: {
  todayStats: Array<{ label: string; value: string; icon: LucideIcon; tone: Tone }>;
}) {
  return (
    <div className="dashboard-panel-enter space-y-6">
      <WelcomeHero stats={todayStats} />
      <ForMeCompactActions />

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_420px] 2xl:grid-cols-[minmax(0,1fr)_460px]">
        <ForMeOverviewCards />
        <ForMeSidePanel />
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <ForMeTodayTasks />
        <ForMeActivityFeed />
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <ForMeActiveSupportsSlim />
        <ForMeMessagesSlim />
      </section>
    </div>
  );
}


function ForMeCompactActions() {
  return (
    <section className="dashboard-card p-3">
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
        {quickActions.map((item) => {
          const Icon = item.icon;
          const tone = toneClasses[item.tone];

          return (
            <Link
              key={item.title}
              href={item.href}
              className="group flex items-center gap-3 rounded-2xl px-3 py-3 text-right transition hover:bg-violet-50"
            >
              <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl transition group-hover:scale-105", tone.soft, tone.text)}>
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-black text-slate-800">{item.title}</span>
                <span className="mt-1 block text-[11px] font-bold text-slate-400">{item.description}</span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function ForMeOverviewCards() {
  const visibleCards = summaryCards.slice(0, 4);

  return (
    <section className="grid gap-4 sm:grid-cols-2">
      {visibleCards.map((item) => {
        const Icon = item.icon;
        const tone = toneClasses[item.tone];

        return (
          <Link
            key={item.title}
            href={item.href}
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

function ForMeTodayTasks() {
  const visibleTasks = taskItems.slice(0, 3);

  return (
    <SectionShell
      title="کارهای امروز"
      subtitle="فقط مهم‌ترین کارهایی که بهتر است الان پیگیری شوند."
      action="مشاهده همه"
      icon={CalendarCheck}
    >
      <div className="space-y-3">
        {visibleTasks.map((item) => {
          const Icon = item.icon;
          const tone = toneClasses[item.tone];

          return (
            <article
              key={item.title}
              className="grid gap-3 rounded-3xl border border-violet-100 bg-white p-3 text-right transition hover:bg-violet-50/35 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center"
            >
              <span className={cn("grid h-10 w-10 place-items-center rounded-2xl", tone.soft, tone.text)}>
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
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

function ForMeActivityFeed() {
  const visibleItems = timelineItems.slice(0, 3);

  return (
    <SectionShell title="اتفاق‌های مهم" subtitle="آخرین تغییراتی که واقعاً نیاز به توجه دارند." action="مشاهده همه" icon={Bell}>
      <div className="space-y-3">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const tone = toneClasses[item.tone];

          return (
            <article key={item.title} className="flex gap-3 rounded-3xl border border-violet-100 bg-white p-3 text-right transition hover:bg-violet-50/35">
              <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl", tone.soft, tone.text)}>
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-black text-slate-950">{item.title}</h3>
                  <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-black", tone.soft, tone.text)}>{item.tag}</span>
                </div>
                <p className="line-clamp-2 text-xs font-bold leading-6 text-slate-500">{item.description}</p>
                <p className="mt-2 text-[11px] font-bold text-slate-400">{item.time}</p>
              </div>
            </article>
          );
        })}
      </div>
    </SectionShell>
  );
}

function ForMeActiveSupportsSlim() {
  return (
    <SectionShell title="حمایت‌ها و پاداش‌ها" subtitle="مواردی که ارزش پیگیری سریع دارند." action="پیگیری حمایت‌ها" icon={Heart}>
      <div className="grid gap-3 sm:grid-cols-2">
        {supportCards.slice(0, 2).map((item) => (
          <SmallTrackingCard key={item.title} item={item} button="جزئیات" />
        ))}
      </div>
    </SectionShell>
  );
}

function ForMeMessagesSlim() {
  return (
    <SectionShell title="گفت‌وگوهای اخیر" subtitle="آخرین پیام‌های مهم." action="رفتن به پیام‌ها" icon={MessageCircle}>
      <div className="space-y-3">
        {messages.slice(0, 2).map((item) => {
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
  primaryIcon: PrimaryIcon = Plus,
  onPrimaryAction,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  primaryAction?: string;
  primaryIcon?: LucideIcon;
  onPrimaryAction?: () => void;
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
            onClick={onPrimaryAction}
            className="inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 py-3 text-sm font-black text-white shadow-[0_16px_34px_rgba(109,40,217,0.18)] transition hover:-translate-y-0.5 hover:bg-violet-800 sm:w-fit xl:w-auto xl:shrink-0"
          >
            <PrimaryIcon className="h-4 w-4 shrink-0" />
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

function WorkItemCard({ item, onOpen }: { item: WorkItem; onOpen?: () => void }) {
  const Icon = item.icon;
  const tone = toneClasses[item.tone];

  return (
    <article className="group flex h-full min-h-[300px] flex-col rounded-3xl border border-violet-100 bg-white p-4 text-right transition hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_16px_34px_rgba(76,29,149,0.06)] sm:min-h-[320px]">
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


type EntityDetailKind = "product" | "idea" | "need";

function EntityDetailPanel({
  item,
  kind,
  onBack,
}: {
  item: WorkItem;
  kind: EntityDetailKind;
  onBack: () => void;
}) {
  const [editMode, setEditMode] = useState(false);
  const Icon = item.icon;
  const tone = toneClasses[item.tone];
  const seed = item.title.length + item.subtitle.length;

  const baseTrend = [
    { day: "ش", value: 42 + (seed % 18) },
    { day: "ی", value: 54 + (seed % 21) },
    { day: "د", value: 48 + (seed % 25) },
    { day: "س", value: 63 + (seed % 18) },
    { day: "چ", value: 58 + (seed % 26) },
    { day: "پ", value: 72 + (seed % 16) },
    { day: "ج", value: 66 + (seed % 22) },
  ];

  const detail = {
    product: {
      eyebrow: "جزئیات محصول",
      title: "داشبورد محصول",
      subtitle: "وضعیت انتشار، کیفیت صفحه، پیام‌ها، درخواست‌های خرید و تحلیل عملکرد محصول را از همین صفحه مدیریت کن.",
      primaryAction: "ویرایش محصول",
      publicAction: "مشاهده صفحه عمومی",
      stats: [
        { label: "بازدید محصول", value: "۲,۴۰۰", detail: "۱۲٪ رشد نسبت به هفته قبل", icon: TrendingUp, tone: "violet" as Tone },
        { label: "درخواست خرید/اطلاعات", value: "۱۸", detail: "۴ مورد نیازمند پاسخ", icon: Inbox, tone: "sky" as Tone },
        { label: "نرخ تبدیل", value: "۷.۵٪", detail: "از بازدید به درخواست", icon: Target, tone: "emerald" as Tone },
        { label: "امتیاز کیفیت", value: "۷۶٪", detail: "۳ مورد قابل بهبود", icon: Sparkles, tone: "orange" as Tone },
      ],
      mainFields: [
        { label: "نام محصول", value: item.title, icon: Box, tone: "violet" as Tone },
        { label: "دسته‌بندی", value: "نرم‌افزار و ابزار فروش", icon: LayoutGrid, tone: "sky" as Tone },
        { label: "قیمت / مدل خرید", value: "اشتراک ماهانه · قیمت نیازمند تکمیل", icon: CreditCard, tone: "orange" as Tone },
        { label: "روش دریافت", value: "لینک خرید یا درخواست اطلاعات", icon: Globe2, tone: "emerald" as Tone },
        { label: "وضعیت انتشار", value: item.status, icon: CheckCircle2, tone: item.tone },
        { label: "آخرین بروزرسانی", value: "امروز، ۱۰:۴۲", icon: CalendarCheck, tone: "slate" as Tone },
      ],
      checklistTitle: "کیفیت صفحه محصول",
      checklistSubtitle: "مواردی که روی اعتماد و نرخ تبدیل صفحه محصول اثر مستقیم دارند.",
      checklist: [
        { title: "تصویر اصلی محصول", desc: "تصویر اصلی بارگذاری شده و قابل قبول است.", done: true, tone: "emerald" as Tone },
        { title: "تصویر دوم / نمونه واقعی", desc: "تصویر دوم کیفیت کافی ندارد و باید واقعی‌تر شود.", done: false, tone: "sky" as Tone },
        { title: "قیمت و روش خرید", desc: "قیمت یا مسیر خرید هنوز کامل و شفاف نیست.", done: false, tone: "orange" as Tone },
        { title: "توضیح کامل و FAQ", desc: "توضیح کامل ثبت شده اما سوالات پرتکرار بهتر است اضافه شود.", done: true, tone: "violet" as Tone },
      ],
      specialTitle: "وضعیت بررسی و انتشار",
      specialSubtitle: "آخرین پیام‌های بررسی و نقص‌هایی که باید قبل از انتشار کامل رفع شوند.",
      specialItems: [
        { title: "روش خرید را کامل کن", desc: "برای محصول آموزشی هنوز روش خرید مشخص نیست.", status: "مهم", icon: CreditCard, tone: "orange" as Tone },
        { title: "پیام کاربران را پاسخ بده", desc: "۲ پیام درباره ارسال شهرستان ثبت شده است.", status: "پاسخ", icon: MessageCircle, tone: "violet" as Tone },
        { title: "تصویر دوم را بهبود بده", desc: "برای اعتماد بیشتر، تصویر واقعی‌تر بارگذاری کن.", status: "بهبود", icon: Sparkles, tone: "sky" as Tone },
      ],
      interactionTitle: "پیام‌ها و درخواست‌های کاربران",
      interactionSubtitle: "درخواست‌های خرید، پیام‌های محصول و سوال‌های کاربران.",
      interactions: [
        { name: "سارا محمدی", subject: "سوال درباره ارسال محصول", status: "بی‌پاسخ", tone: "orange" as Tone },
        { name: "مهدی کریمی", subject: "درخواست اطلاعات قیمت", status: "پاسخ داده شد", tone: "emerald" as Tone },
        { name: "نیلوفر احمدی", subject: "درخواست دموی محصول", status: "جدید", tone: "violet" as Tone },
      ],
      editFields: [
        { label: "نام محصول", value: item.title },
        { label: "قیمت", value: "۲۹۰,۰۰۰ تومان" },
        { label: "روش خرید", value: "درخواست اطلاعات / لینک پرداخت" },
        { label: "دسته‌بندی", value: "نرم‌افزار فروش" },
      ],
      textareaLabel: "توضیح کامل محصول",
    },
    idea: {
      eyebrow: "جزئیات ایده و همراهی",
      title: "داشبورد ایده و همراهی",
      subtitle: "اعتبارسنجی، همراه‌ها، مسیر ساخت، حمایت مالی، پاداش‌ها و ریسک‌های ایده را از همین صفحه پیگیری کن.",
      primaryAction: "ویرایش ایده",
      publicAction: "مشاهده صفحه همراهی",
      stats: [
        { label: "علاقه‌مندها", value: "۴۸", detail: "۹ نفر حاضر به تست", icon: Users, tone: "violet" as Tone },
        { label: "همراهان", value: "۳۵۲", detail: "۱۲ روز تا پایان کمپین", icon: Heart, tone: "rose" as Tone },
        { label: "حمایت جمع‌شده", value: "۸۹۲هزار", detail: "۷۴٪ هدف مالی", icon: WalletCards, tone: "emerald" as Tone },
        { label: "ریسک ساخت", value: "متوسط", detail: "۲ ابهام باقی مانده", icon: ShieldCheck, tone: "orange" as Tone },
      ],
      mainFields: [
        { label: "عنوان ایده", value: item.title, icon: Lightbulb, tone: "orange" as Tone },
        { label: "مرحله فعلی", value: "اعتبارسنجی و جذب همراه", icon: Target, tone: "violet" as Tone },
        { label: "مخاطب هدف", value: "فروشگاه‌های کوچک و سازنده‌های مستقل", icon: Users, tone: "sky" as Tone },
        { label: "هدف مالی", value: "۱,۲۰۰,۰۰۰ تومان", icon: WalletCards, tone: "emerald" as Tone },
        { label: "وضعیت کمپین", value: item.status, icon: Heart, tone: item.tone },
        { label: "آخرین آپدیت", value: "۳ روز پیش", icon: Bell, tone: "orange" as Tone },
      ],
      checklistTitle: "مسیر ساخت و اعتماد",
      checklistSubtitle: "مرحله‌های اصلی که باید برای اعتماد همراهان شفاف باشند.",
      checklist: [
        { title: "تحقیق و نیازسنجی", desc: "مسئله و مخاطب هدف مشخص شده است.", done: true, tone: "emerald" as Tone },
        { title: "طراحی نمونه اولیه", desc: "وایرفریم اولیه آماده اما نیازمند بازخورد تسترهاست.", done: true, tone: "violet" as Tone },
        { title: "شفاف‌سازی پاداش‌ها", desc: "زمان فعال شدن پاداش نقره‌ای باید واضح‌تر شود.", done: false, tone: "orange" as Tone },
        { title: "گزارش ساخت جدید", desc: "۳ روز از آخرین آپدیت گذشته است.", done: false, tone: "sky" as Tone },
      ],
      specialTitle: "مسیر ساخت",
      specialSubtitle: "وضعیت فعلی ایده از اعتبارسنجی تا انتشار محصول.",
      specialItems: [
        { title: "اعتبارسنجی", desc: "۴۸ علاقه‌مند و ۹ تستر اولیه ثبت شده‌اند.", status: "فعال", icon: CheckCircle2, tone: "emerald" as Tone },
        { title: "پروتوتایپ", desc: "نمونه اولیه در حال آماده‌سازی برای تست محدود است.", status: "در جریان", icon: Sparkles, tone: "violet" as Tone },
        { title: "کمپین همراهی", desc: "۷۴٪ از هدف مالی تکمیل شده است.", status: "جذب حمایت", icon: Heart, tone: "rose" as Tone },
      ],
      interactionTitle: "همراهان و آپدیت‌ها",
      interactionSubtitle: "بازخورد تسترها، گزارش ساخت و وضعیت پاداش‌ها.",
      interactions: [
        { name: "آپدیت ساخت", subject: "گزارش جدید باید منتشر شود", status: "فوری", tone: "orange" as Tone },
        { name: "تسترهای اولیه", subject: "۹ تستر منتظر پاسخ هستند", status: "پاسخ", tone: "violet" as Tone },
        { name: "پاداش نقره‌ای", subject: "زمان فعال‌سازی شفاف نیست", status: "ویرایش", tone: "sky" as Tone },
      ],
      editFields: [
        { label: "عنوان ایده", value: item.title },
        { label: "مخاطب هدف", value: "فروشگاه‌های کوچک" },
        { label: "هدف مالی", value: "۱,۲۰۰,۰۰۰ تومان" },
        { label: "مرحله فعلی", value: "اعتبارسنجی" },
      ],
      textareaLabel: "مسئله، راه‌حل و مسیر ساخت",
    },
    need: {
      eyebrow: "جزئیات نیاز",
      title: "داشبورد نیاز",
      subtitle: "تقاضا، حمایت کاربران، پاسخ سازنده‌ها، محصول‌های مرتبط و احتمال تبدیل نیاز به محصول را بررسی کن.",
      primaryAction: "ویرایش نیاز",
      publicAction: "مشاهده صفحه نیاز",
      stats: [
        { label: "حمایت‌ها", value: "۵۶", detail: "رشد ۱۸٪ در هفته", icon: Heart, tone: "rose" as Tone },
        { label: "حاضر به تست", value: "۱۴", detail: "کاربر آماده تست", icon: CheckCircle2, tone: "emerald" as Tone },
        { label: "پاسخ سازنده‌ها", value: "۸", detail: "۳ پاسخ نیازمند بررسی", icon: MessageCircle, tone: "violet" as Tone },
        { label: "داغی نیاز", value: "۸۱٪", detail: "تقاضای بالا برای ساخت", icon: Target, tone: "orange" as Tone },
      ],
      mainFields: [
        { label: "عنوان نیاز", value: item.title, icon: ClipboardList, tone: "sky" as Tone },
        { label: "شدت نیاز", value: "زیاد · کاربران حاضر به تست هستند", icon: Target, tone: "orange" as Tone },
        { label: "گروه هدف", value: "فروشگاه‌های کوچک و مربی‌های مستقل", icon: Users, tone: "violet" as Tone },
        { label: "دسته‌بندی", value: "فروش، سفارش و مدیریت مشتری", icon: LayoutGrid, tone: "sky" as Tone },
        { label: "وضعیت نیاز", value: item.status, icon: CheckCircle2, tone: item.tone },
        { label: "تاریخ ثبت", value: "۲ هفته پیش", icon: CalendarCheck, tone: "slate" as Tone },
      ],
      checklistTitle: "کیفیت تعریف نیاز",
      checklistSubtitle: "هرچه نیاز دقیق‌تر باشد، اتصال به سازنده و محصول سریع‌تر می‌شود.",
      checklist: [
        { title: "مشکل واضح است", desc: "سناریوی اصلی کاربر قابل فهم است.", done: true, tone: "emerald" as Tone },
        { title: "مخاطب هدف مشخص است", desc: "گروه هدف نیاز به‌خوبی مشخص شده است.", done: true, tone: "violet" as Tone },
        { title: "مثال واقعی نیاز دارد", desc: "یک مثال واقعی از موقعیت کاربر اضافه کن.", done: false, tone: "orange" as Tone },
        { title: "تمایل به پرداخت", desc: "بودجه یا تمایل پرداخت هنوز روشن نیست.", done: false, tone: "sky" as Tone },
      ],
      specialTitle: "اتصال به سازنده و محصول",
      specialSubtitle: "محصول‌ها، ایده‌ها و سازنده‌های مرتبط با این نیاز.",
      specialItems: [
        { title: "محصول مرتبط پیدا شد", desc: "ابزار مدیریت سفارش می‌تواند بخشی از نیاز را پوشش دهد.", status: "مرتبط", icon: Box, tone: "emerald" as Tone },
        { title: "سازنده علاقه‌مند", desc: "یک سازنده برای ساخت نمونه اولیه اعلام آمادگی کرده است.", status: "جدید", icon: User, tone: "violet" as Tone },
        { title: "ایده پیشنهادی", desc: "ایده داشبورد ساده فروش با این نیاز هم‌پوشانی دارد.", status: "پیشنهاد", icon: Lightbulb, tone: "orange" as Tone },
      ],
      interactionTitle: "پاسخ‌ها و گفت‌وگوها",
      interactionSubtitle: "پاسخ سازنده‌ها، پیشنهاد راه‌حل و محصول‌های مرتبط.",
      interactions: [
        { name: "علی رضایی", subject: "پیشنهاد نمونه اولیه ساده", status: "جدید", tone: "violet" as Tone },
        { name: "سازنده محصول فروش", subject: "محصول مرتبط معرفی کرده", status: "مرتبط", tone: "emerald" as Tone },
        { name: "کاربر تستر", subject: "آماده تست نسخه اولیه", status: "تستر", tone: "sky" as Tone },
      ],
      editFields: [
        { label: "عنوان نیاز", value: item.title },
        { label: "مخاطب هدف", value: "فروشگاه‌های کوچک" },
        { label: "شدت نیاز", value: "زیاد" },
        { label: "دسته‌بندی", value: "مدیریت سفارش" },
      ],
      textareaLabel: "توضیح مشکل و سناریوی استفاده",
    },
  }[kind];

  const analysisRows = kind === "product"
    ? [
        { label: "کیفیت صفحه", value: 78, tone: "violet" as Tone },
        { label: "اعتماد خرید", value: 64, tone: "emerald" as Tone },
        { label: "پاسخ‌گویی پیام‌ها", value: 56, tone: "sky" as Tone },
        { label: "نیاز به اصلاح", value: 42, tone: "orange" as Tone },
      ]
    : kind === "idea"
      ? [
          { label: "اعتبارسنجی", value: 74, tone: "violet" as Tone },
          { label: "اعتماد همراه‌ها", value: 69, tone: "emerald" as Tone },
          { label: "شفافیت مسیر ساخت", value: 58, tone: "sky" as Tone },
          { label: "ریسک باقی‌مانده", value: 39, tone: "orange" as Tone },
        ]
      : [
          { label: "وضوح مسئله", value: 82, tone: "violet" as Tone },
          { label: "شدت تقاضا", value: 76, tone: "orange" as Tone },
          { label: "جذابیت برای سازنده", value: 66, tone: "emerald" as Tone },
          { label: "آمادگی تست", value: 59, tone: "sky" as Tone },
        ];

  return (
    <div className="dashboard-panel-enter space-y-5">
      <section className="dashboard-card overflow-hidden p-4 sm:p-5 lg:p-6">
        <div className="flex min-w-0 flex-col justify-between gap-4 xl:flex-row xl:items-center">
          <div className="flex min-w-0 items-start gap-3 text-right sm:gap-4">
            <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-[22px] sm:h-16 sm:w-16 sm:rounded-[26px]", tone.soft, tone.text)}>
              <Icon className="h-6 w-6 sm:h-8 sm:w-8" />
            </span>

            <div>
              <button
                type="button"
                onClick={onBack}
                className="mb-3 inline-flex items-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-50"
              >
                <ArrowLeft className="h-4 w-4 rotate-180" />
                بازگشت به لیست
              </button>
              <span className={cn("mb-3 inline-flex rounded-full px-3 py-1.5 text-xs font-black", tone.soft, tone.text)}>
                {detail.eyebrow}
              </span>
              <h1 className="break-words text-xl font-black leading-tight text-slate-950 sm:text-2xl lg:text-3xl">{item.title}</h1>
              <p className="mt-2 max-w-3xl text-sm font-bold leading-7 text-slate-500">{detail.subtitle}</p>
            </div>
          </div>

          <div className="grid w-full gap-3 sm:w-auto sm:grid-cols-2 xl:flex xl:items-center">
            <button
              type="button"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 transition hover:bg-violet-50"
            >
              <Globe2 className="h-4 w-4" />
              {detail.publicAction}
            </button>
            <button
              type="button"
              onClick={() => setEditMode((current) => !current)}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 text-sm font-black text-white shadow-[0_14px_30px_rgba(124,58,237,0.18)] transition hover:-translate-y-0.5 hover:bg-violet-800"
            >
              <Pencil className="h-4 w-4" />
              {editMode ? "بستن ویرایش" : detail.primaryAction}
            </button>
          </div>
        </div>
      </section>

      <DashboardMetricCards items={detail.stats} />

      <section className="grid min-w-0 items-start gap-4 lg:gap-5 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-5">
          <section className="dashboard-card p-4 sm:p-5 lg:p-6">
            <div className="mb-5 flex items-center gap-3 text-right">
              <span className="grid h-12 w-12 place-items-center rounded-[20px] bg-violet-50 text-violet-700">
                <LayoutGrid className="h-6 w-6" />
              </span>
              <div>
                <h2 className="text-xl font-black text-slate-950">اطلاعات اصلی</h2>
                <p className="mt-1 text-xs font-bold text-slate-500">اطلاعات پایه‌ای که باید برای تصمیم‌گیری سریع دیده شود.</p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {detail.mainFields.map((field) => {
                const FieldIcon = field.icon;
                const fieldTone = toneClasses[field.tone];

                return (
                  <div key={field.label} className="rounded-[1.35rem] border border-violet-100 bg-white p-4 text-right">
                    <div className="mb-3 flex items-center gap-3">
                      <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl", fieldTone.soft, fieldTone.text)}>
                        <FieldIcon className="h-5 w-5" />
                      </span>
                      <p className="text-xs font-black text-slate-400">{field.label}</p>
                    </div>
                    <p className="text-sm font-black leading-7 text-slate-800">{field.value}</p>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="dashboard-card p-4 sm:p-5 lg:p-6">
            <div className="mb-5 flex items-center gap-3 text-right">
              <span className="grid h-12 w-12 place-items-center rounded-[20px] bg-violet-50 text-violet-700">
                <TrendingUp className="h-6 w-6" />
              </span>
              <div>
                <h2 className="text-xl font-black text-slate-950">تحلیل عملکرد</h2>
                <p className="mt-1 text-xs font-bold text-slate-500">
                  نمودار ۷ روز اخیر برای {kind === "product" ? "بازدید و درخواست محصول" : kind === "idea" ? "همراهی و علاقه‌مندی ایده" : "حمایت و پاسخ‌های نیاز"}.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto pb-2">
              <div className="flex h-[210px] min-w-[520px] items-end gap-2 rounded-[1.6rem] border border-violet-100 bg-gradient-to-b from-violet-50/70 to-white p-4 sm:h-[230px]">
                {baseTrend.map((point) => (
                <div key={point.day} className="flex h-full flex-1 flex-col justify-end gap-2">
                  <div className="flex flex-1 items-end rounded-full bg-white/70 p-1">
                    <div
                      className="w-full rounded-full bg-gradient-to-t from-violet-700 to-purple-400 shadow-[0_10px_22px_rgba(124,58,237,0.20)] transition-all"
                      style={{ height: `${point.value}%` }}
                    />
                  </div>
                  <span className="text-center text-[11px] font-black text-slate-400">{point.day}</span>
                </div>
                ))}
              </div>
            </div>
          </section>

          <section className="dashboard-card p-4 sm:p-5 lg:p-6">
            <div className="mb-5 flex items-center gap-3 text-right">
              <span className="grid h-12 w-12 place-items-center rounded-[20px] bg-emerald-50 text-emerald-700">
                <Target className="h-6 w-6" />
              </span>
              <div>
                <h2 className="text-xl font-black text-slate-950">شاخص‌های تحلیلی</h2>
                <p className="mt-1 text-xs font-bold text-slate-500">تحلیل سریع برای اینکه بفهمی کدام بخش نیاز به بهبود دارد.</p>
              </div>
            </div>

            <div className="space-y-4">
              {analysisRows.map((row) => {
                const rowTone = toneClasses[row.tone];

                return (
                  <div key={row.label}>
                    <div className="mb-2 flex items-center justify-between text-xs font-black">
                      <span className="text-slate-600">{row.label}</span>
                      <span className={rowTone.text}>{row.value}٪</span>
                    </div>
                    <div className="h-3 overflow-hidden rounded-full bg-violet-50">
                      <div className={cn("h-full rounded-full", rowTone.dot)} style={{ width: `${row.value}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <aside className="space-y-5">
          <section className="dashboard-card p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-3 text-right">
              <span className={cn("grid h-11 w-11 place-items-center rounded-2xl", tone.soft, tone.text)}>
                <CheckCircle2 className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-black text-slate-950">{detail.checklistTitle}</h2>
                <p className="mt-1 text-xs font-bold text-slate-500">{detail.checklistSubtitle}</p>
              </div>
            </div>

            <div className="space-y-3">
              {detail.checklist.map((row) => {
                const rowTone = toneClasses[row.tone];

                return (
                  <div key={row.title} className="rounded-[1.2rem] border border-violet-100 bg-white p-3 text-right">
                    <div className="flex items-start gap-3">
                      <span className={cn("mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl", row.done ? "bg-emerald-50 text-emerald-700" : rowTone.soft, row.done ? "" : rowTone.text)}>
                        {row.done ? <CheckCircle2 className="h-4 w-4" /> : <Target className="h-4 w-4" />}
                      </span>
                      <div>
                        <p className="text-sm font-black text-slate-800">{row.title}</p>
                        <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{row.desc}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="dashboard-card p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-3 text-right">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-orange-50 text-orange-700">
                <Sparkles className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-lg font-black text-slate-950">{detail.specialTitle}</h2>
                <p className="mt-1 text-xs font-bold text-slate-500">{detail.specialSubtitle}</p>
              </div>
            </div>

            <div className="space-y-2.5">
              {detail.specialItems.map((row) => {
                const RowIcon = row.icon;
                const rowTone = toneClasses[row.tone];

                return (
                  <div key={row.title} className="rounded-[1.2rem] border border-violet-100 bg-white p-3 text-right">
                    <div className="flex items-start gap-3">
                      <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-2xl", rowTone.soft, rowTone.text)}>
                        <RowIcon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <p className="text-sm font-black text-slate-800">{row.title}</p>
                          <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black", rowTone.soft, rowTone.text)}>{row.status}</span>
                        </div>
                        <p className="text-xs font-bold leading-6 text-slate-500">{row.desc}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </aside>
      </section>

      <section className="dashboard-card p-4 sm:p-5 lg:p-6">
        <div className="mb-5 flex items-center gap-3 text-right">
          <span className="grid h-12 w-12 place-items-center rounded-[20px] bg-sky-50 text-sky-700">
            <MessageCircle className="h-6 w-6" />
          </span>
          <div>
            <h2 className="text-xl font-black text-slate-950">{detail.interactionTitle}</h2>
            <p className="mt-1 text-xs font-bold text-slate-500">{detail.interactionSubtitle}</p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {detail.interactions.map((row) => {
            const rowTone = toneClasses[row.tone];

            return (
              <article key={`${row.name}-${row.subject}`} className="rounded-[1.4rem] border border-violet-100 bg-white p-4 text-right transition hover:bg-violet-50/25">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className={cn("rounded-full px-3 py-1 text-[11px] font-black", rowTone.soft, rowTone.text)}>{row.status}</span>
                  <span className={cn("grid h-9 w-9 place-items-center rounded-2xl", rowTone.soft, rowTone.text)}>
                    <MessageCircle className="h-4 w-4" />
                  </span>
                </div>
                <h3 className="text-sm font-black text-slate-950">{row.name}</h3>
                <p className="mt-2 text-xs font-bold leading-6 text-slate-500">{row.subject}</p>
              </article>
            );
          })}
        </div>
      </section>

      {editMode ? (
        <section className="dashboard-card p-4 sm:p-5 lg:p-6">
          <div className="mb-5 flex items-center gap-3 text-right">
            <span className="grid h-12 w-12 place-items-center rounded-[20px] bg-violet-50 text-violet-700">
              <Pencil className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-xl font-black text-slate-950">ویرایش اطلاعات</h2>
              <p className="mt-1 text-xs font-bold text-slate-500">فیلدهای این فرم مخصوص همین نوع صفحه چیده شده‌اند و آماده اتصال به API هستند.</p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {detail.editFields.map((field) => (
              <label key={field.label} className="block text-right">
                <span className="mb-2 block text-xs font-black text-slate-700">{field.label}</span>
                <input
                  defaultValue={field.value}
                  className="h-[52px] w-full min-w-0 rounded-[20px] border border-violet-100 bg-white px-4 text-sm font-extrabold text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100 sm:h-[56px] sm:rounded-[22px]"
                />
              </label>
            ))}
            <label className="block text-right lg:col-span-2">
              <span className="mb-2 block text-xs font-black text-slate-700">{detail.textareaLabel}</span>
              <textarea
                defaultValue={item.subtitle}
                className="min-h-[132px] w-full min-w-0 resize-none rounded-[20px] border border-violet-100 bg-white p-4 text-sm font-bold leading-8 text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100 sm:min-h-[150px] sm:rounded-[22px]"
              />
            </label>
          </div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => setEditMode(false)}
              className="min-h-[52px] flex-1 rounded-[20px] border border-violet-100 bg-white text-sm font-black text-slate-600 transition hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-700"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={() => setEditMode(false)}
              className="min-h-[52px] flex-1 rounded-[20px] bg-violet-700 text-sm font-black text-white shadow-[0_16px_34px_rgba(124,58,237,0.18)] transition hover:-translate-y-0.5 hover:bg-violet-800"
            >
              ذخیره تغییرات
            </button>
          </div>
        </section>
      ) : null}
    </div>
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

type CompactActionItem = {
  title: string;
  context: string;
  meta: string;
  status: string;
  tone: Tone;
  icon: LucideIcon;
  action: string;
};

function CompactActionStrip({
  title,
  subtitle,
  icon: HeaderIcon,
  items,
  limit = 3,
}: {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  items: CompactActionItem[];
  limit?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const visibleItems = expanded ? items : items.slice(0, limit);
  const hiddenCount = Math.max(0, items.length - limit);

  return (
    <section className="dashboard-card p-3 sm:p-4">
      <div className="mb-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3 text-right">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
            <HeaderIcon className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-black text-slate-950">{title}</h2>
            <p className="mt-1 text-xs font-bold text-slate-500">{subtitle}</p>
          </div>
        </div>

        {hiddenCount > 0 ? (
          <button
            type="button"
            onClick={() => setExpanded((current) => !current)}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-50 px-4 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-100"
          >
            {expanded ? "نمایش کمتر" : `مشاهده ${hiddenCount} مورد دیگر`}
            <ArrowLeft className={cn("h-4 w-4 transition", expanded ? "rotate-90" : "")} />
          </button>
        ) : null}
      </div>

      <div className="grid gap-2 xl:grid-cols-3">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const tone = toneClasses[item.tone];

          return (
            <article
              key={`${item.context}-${item.title}`}
              className="group grid min-h-[104px] gap-3 rounded-[1.25rem] border border-violet-100 bg-white p-3 text-right transition hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50/25 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center xl:grid-cols-[auto_minmax(0,1fr)_auto]"
            >
              <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl", tone.soft, tone.text)}>
                <Icon className="h-5 w-5" />
              </span>

              <div className="min-w-0">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-black", tone.soft, tone.text)}>
                    {item.status}
                  </span>
                  <p className="truncate text-[11px] font-black text-slate-400">{item.context}</p>
                </div>
                <h3 className="text-sm font-black leading-6 text-slate-950">{item.title}</h3>
                <p className="mt-0.5 truncate text-[11px] font-bold text-slate-500">{item.meta}</p>
              </div>

              <button className="inline-flex cursor-pointer items-center justify-center rounded-2xl bg-white px-3 py-2 text-[11px] font-black text-violet-700 ring-1 ring-violet-100 transition hover:bg-violet-50 sm:self-center lg:col-span-2 xl:col-span-1">
                {item.action}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}


type DashboardMetricItem = {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  tone: Tone;
};

type StatusPanelItem = {
  title: string;
  description: string;
  status: string;
  tone: Tone;
  icon: LucideIcon;
};

function SpecDashboardPanel({
  eyebrow,
  title,
  subtitle,
  icon,
  primaryAction,
  metrics,
  actionsTitle,
  actionsSubtitle,
  actionsIcon,
  actions,
  listTitle,
  listSubtitle,
  listIcon,
  statuses,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  primaryAction?: string;
  metrics?: DashboardMetricItem[];
  actionsTitle?: string;
  actionsSubtitle?: string;
  actionsIcon?: LucideIcon;
  actions?: CompactActionItem[];
  listTitle: string;
  listSubtitle: string;
  listIcon: LucideIcon;
  statuses: StatusPanelItem[];
  children?: ReactNode;
}) {
  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader eyebrow={eyebrow} title={title} subtitle={subtitle} icon={icon} primaryAction={primaryAction} />

      {metrics?.length ? <DashboardMetricCards items={metrics} /> : null}

      {actions?.length && actionsTitle && actionsSubtitle && actionsIcon ? (
        <CompactActionStrip title={actionsTitle} subtitle={actionsSubtitle} icon={actionsIcon} items={actions} />
      ) : null}

      <SectionShell title={listTitle} subtitle={listSubtitle} icon={listIcon}>
        <StatusList items={statuses} />
      </SectionShell>

      {children}
    </div>
  );
}

function TodayTasksDashboardPanel() {
  return (
    <SpecDashboardPanel
      eyebrow="نمای کلی"
      title="کارهای من"
      subtitle="همه اقدام‌های فوری، مالی، پیام، احراز و سازنده در یک صف اولویت‌دار نمایش داده می‌شوند."
      icon={CalendarCheck}
      metrics={[
        { label: "فوری", value: "۱", detail: "پرداخت یا کمپین نیازمند اقدام", icon: Target, tone: "orange" },
        { label: "مهم", value: "۳", detail: "پاداش، پیام و محصول", icon: Bell, tone: "violet" },
        { label: "پیام بی‌پاسخ", value: "۲", detail: "در گفت‌وگو و مرکز سازنده", icon: MessageCircle, tone: "sky" },
        { label: "احراز ناقص", value: "۱", detail: "برای کمپین پولی", icon: ShieldCheck, tone: "emerald" },
      ]}
      actionsTitle="اقدام‌های اولویت‌دار"
      actionsSubtitle="همان چیزی که سند برای Needs Action و هشدارهای اقدام‌پذیر می‌خواهد."
      actionsIcon={Target}
      actions={[
        { title: "پرداخت ناموفق را دوباره تلاش کن", context: "خرید و مالی", meta: "شماره تلاش RWJ-8170", status: "فوری", tone: "orange", icon: CreditCard, action: "پرداخت" },
        { title: "۲ پیام بی‌پاسخ داری", context: "گفت‌وگوها", meta: "آخرین پیام: ۱ ساعت پیش", status: "پاسخ", tone: "violet", icon: MessageCircle, action: "پاسخ" },
        { title: "احراز سازنده را تکمیل کن", context: "مرکز سازنده", meta: "برای فعال‌سازی کمپین", status: "ناقص", tone: "sky", icon: ShieldCheck, action: "تکمیل" },
      ]}
      listTitle="لیست کامل کارها"
      listSubtitle="هر ردیف باید CTA مستقیم داشته باشد و فقط اطلاع‌رسانی خام نباشد."
      listIcon={ClipboardList}
      statuses={[
        { title: "پاداش کمپین آماده استفاده است", description: "۳ ماه استفاده رایگان تا ۲۵ خرداد اعتبار دارد.", status: "بالا", tone: "emerald", icon: Gift },
        { title: "محصول نیازمند اصلاح است", description: "قیمت و روش خرید باید شفاف‌تر شود.", status: "مهم", tone: "orange", icon: Box },
        { title: "آپدیت کمپین منتشر نشده", description: "۳ روز از آخرین گزارش ساخت گذشته است.", status: "فوری", tone: "violet", icon: TrendingUp },
        { title: "علاقه‌مندی‌های حساب ناقص است", description: "برای شخصی‌سازی خلاصه امروز تکمیل شود.", status: "متوسط", tone: "sky", icon: User },
      ]}
    />
  );
}

function NotificationsDashboardPanel() {
  return (
    <SpecDashboardPanel
      eyebrow="نمای کلی"
      title="اعلان‌ها"
      subtitle="مرکز اعلان‌های مالی، پیام، محصول، نیاز، کمپین، پشتیبانی و ادمین با فیلتر و مسیر اقدام."
      icon={Bell}
      metrics={[
        { label: "خوانده‌نشده", value: "۴", detail: "نیازمند توجه", icon: Bell, tone: "violet" },
        { label: "مالی", value: "۱", detail: "پاداش یا رسید", icon: WalletCards, tone: "emerald" },
        { label: "پیام", value: "۲", detail: "گفت‌وگوهای جدید", icon: MessageCircle, tone: "sky" },
        { label: "سازنده", value: "۱", detail: "آپدیت کمپین", icon: LayoutGrid, tone: "orange" },
      ]}
      actionsTitle="فیلترهای سریع اعلان"
      actionsSubtitle="اعلان مهم باید کاربر را به مسیر اقدام ببرد، نه فقط حذف شود."
      actionsIcon={Search}
      actions={[
        { title: "فقط مالی", context: "رسید، پاداش، refund", meta: "۱ اعلان", status: "مالی", tone: "emerald", icon: WalletCards, action: "فیلتر" },
        { title: "فقط پیام", context: "محصول، نیاز، پشتیبانی", meta: "۲ اعلان", status: "پیام", tone: "violet", icon: MessageCircle, action: "فیلتر" },
        { title: "فقط سازنده", context: "کمپین و احراز", meta: "۱ اعلان", status: "سازنده", tone: "orange", icon: LayoutGrid, action: "فیلتر" },
      ]}
      listTitle="رویدادهای اخیر حساب"
      listSubtitle="با وضعیت خوانده‌شده، آیتم مرتبط و اکشن مستقیم."
      listIcon={Bell}
      statuses={[
        { title: "پاداش اپلیکیشن فروشگاهی آماده شد", description: "کد تخفیف ۳۰٪ آماده کپی است.", status: "مالی", tone: "emerald", icon: Gift },
        { title: "پاسخ تازه به نیاز داشبورد فروش", description: "یک سازنده پیشنهاد نمونه اولیه داده است.", status: "نیاز", tone: "sky", icon: ClipboardList },
        { title: "هشدار ادمین برای کمپین", description: "شفاف‌سازی زمان تحویل پاداش لازم است.", status: "سازنده", tone: "orange", icon: ShieldCheck },
      ]}
    />
  );
}

function FollowedDashboardPanel() {
  return (
    <SpecDashboardPanel
      eyebrow="فعالیت‌های من"
      title="دنبال‌شده‌ها"
      subtitle="دنبال‌کردن از ذخیره‌کردن جداست؛ اینجا کاربر آپدیت محصول، نیاز، ایده و کمپین را دریافت می‌کند."
      icon={Star}
      metrics={[
        { label: "محصول", value: "۵", detail: "با اعلان فعال", icon: Box, tone: "violet" },
        { label: "نیاز", value: "۳", detail: "۲ نیاز آپدیت دارند", icon: ClipboardList, tone: "sky" },
        { label: "کمپین", value: "۲", detail: "۱ گزارش ساخت جدید", icon: Heart, tone: "rose" },
        { label: "اعلان فعال", value: "۸", detail: "قابل تنظیم", icon: Bell, tone: "emerald" },
      ]}
      actionsTitle="آپدیت‌های دنبال‌شده"
      actionsSubtitle="تغییرات مهم آیتم‌هایی که کاربر می‌خواهد از آن‌ها باخبر شود."
      actionsIcon={Bell}
      actions={[
        { title: "نسخه آزمایشی منتشر شد", context: "ابزار مدیریت سفارش", meta: "محصول دنبال‌شده", status: "جدید", tone: "violet", icon: Box, action: "مشاهده" },
        { title: "۳ پاسخ تازه ثبت شد", context: "نیاز داشبورد فروش", meta: "نیاز دنبال‌شده", status: "پاسخ", tone: "sky", icon: ClipboardList, action: "بررسی" },
        { title: "کمپین به ۷۴٪ هدف رسید", context: "اپلیکیشن فروشگاهی", meta: "کمپین دنبال‌شده", status: "رشد", tone: "emerald", icon: TrendingUp, action: "مشاهده" },
      ]}
      listTitle="آیتم‌های دنبال‌شده"
      listSubtitle="کاربر باید بتواند باز کند، لغو دنبال‌کردن بزند و نوع اعلان را تنظیم کند."
      listIcon={Star}
      statuses={[
        { title: "سیستم مدیریت سفارش", description: "آخرین آپدیت: نسخه آزمایشی منتشر شد.", status: "محصول", tone: "violet", icon: Box },
        { title: "نیاز به ابزار رابط کاربری", description: "۳ پاسخ تازه و ۲ سازنده علاقه‌مند.", status: "نیاز", tone: "sky", icon: ClipboardList },
        { title: "کمپین سلامت روان", description: "۱۲ روز باقی‌مانده و ۶۴٪ تکمیل شده.", status: "کمپین", tone: "rose", icon: Heart },
      ]}
    />
  );
}


const walletDepositAmounts = [
  { label: "۱۰۰ هزار", value: "۱۰۰,۰۰۰ تومان" },
  { label: "۲۵۰ هزار", value: "۲۵۰,۰۰۰ تومان" },
  { label: "۵۰۰ هزار", value: "۵۰۰,۰۰۰ تومان" },
  { label: "۱ میلیون", value: "۱,۰۰۰,۰۰۰ تومان" },
];

const walletDepositMethods = [
  { id: "gateway", title: "درگاه پرداخت", description: "پرداخت آنلاین و افزایش فوری اعتبار", icon: CreditCard, tone: "violet" as Tone },
  { id: "saved-card", title: "کارت ذخیره‌شده", description: "پرداخت سریع با کارت تأییدشده", icon: WalletCards, tone: "emerald" as Tone },
  { id: "support-code", title: "کد شارژ / هدیه", description: "ثبت کد اعتبار داخلی یا پاداش معرفی", icon: Gift, tone: "orange" as Tone },
];

function WalletDepositSystem() {
  const [selectedAmount, setSelectedAmount] = useState(walletDepositAmounts[1].value);
  const [customAmount, setCustomAmount] = useState("");
  const [selectedMethod, setSelectedMethod] = useState(walletDepositMethods[0].id);
  const [showReceipt, setShowReceipt] = useState(false);

  const payableAmount = customAmount.trim() ? `${customAmount.trim()} تومان` : selectedAmount;
  const selectedMethodInfo = walletDepositMethods.find((method) => method.id === selectedMethod) ?? walletDepositMethods[0];

  return (
    <section className="dashboard-card overflow-hidden p-4 sm:p-5">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-stretch">
        <div className="relative overflow-hidden rounded-[30px] border border-violet-100 bg-gradient-to-br from-violet-50 via-white to-purple-50 p-4 text-right sm:p-5">
          <div className="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-violet-200/45 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-2 h-48 w-48 rounded-full bg-fuchsia-100/70 blur-3xl" />

          <div className="relative flex flex-col justify-between gap-5 lg:min-h-[390px]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-black text-violet-700 shadow-sm ring-1 ring-violet-100">
                <Plus className="h-4 w-4" />
                واریز به کیف پول
              </span>
              <h2 className="mt-4 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">افزایش موجودی اعتبار رواج</h2>
              <p className="mt-2 max-w-2xl text-sm font-bold leading-7 text-slate-500">
                مبلغ واریزی به «اعتبار رواج» تبدیل می‌شود و فقط برای خرید، حمایت اولیه و پیش‌دسترسی داخل رواج قابل مصرف است.
              </p>
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
              <div className="space-y-4">
                <div>
                  <p className="mb-3 text-sm font-black text-slate-800">مبلغ واریز</p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 2xl:grid-cols-4">
                    {walletDepositAmounts.map((amount) => {
                      const isActive = !customAmount.trim() && selectedAmount === amount.value;
                      return (
                        <button
                          key={amount.value}
                          type="button"
                          onClick={() => {
                            setSelectedAmount(amount.value);
                            setCustomAmount("");
                            setShowReceipt(false);
                          }}
                          className={cn(
                            "min-h-[48px] rounded-[18px] border px-3 text-xs font-black transition-all duration-300 hover:-translate-y-0.5",
                            isActive
                              ? "border-violet-300 bg-violet-700 text-white shadow-[0_14px_34px_rgba(124,58,237,0.20)]"
                              : "border-violet-100 bg-white text-slate-600 hover:bg-violet-50 hover:text-violet-700",
                          )}
                        >
                          {amount.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="block text-right">
                  <span className="mb-2 block text-sm font-black text-slate-800">مبلغ دلخواه</span>
                  <div className="flex min-h-[56px] items-center gap-2 rounded-[22px] border border-violet-100 bg-white px-4 transition focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
                    <Coins className="h-5 w-5 shrink-0 text-violet-600" />
                    <input
                      dir="rtl"
                      inputMode="numeric"
                      value={customAmount}
                      onChange={(event) => {
                        setCustomAmount(event.target.value);
                        setShowReceipt(false);
                      }}
                      placeholder="مثلاً ۳۰۰,۰۰۰"
                      className="min-w-0 flex-1 bg-transparent text-sm font-black text-slate-800 outline-none placeholder:text-slate-300"
                    />
                    <span className="text-xs font-black text-slate-400">تومان</span>
                  </div>
                </label>
              </div>

              <div className="rounded-[26px] border border-violet-100 bg-white/82 p-3 shadow-[0_18px_42px_rgba(124,58,237,0.07)] backdrop-blur">
                <p className="mb-3 px-1 text-sm font-black text-slate-800">روش واریز</p>
                <div className="space-y-2">
                  {walletDepositMethods.map((method) => {
                    const Icon = method.icon;
                    const tone = toneClasses[method.tone];
                    const isActive = selectedMethod === method.id;
                    return (
                      <button
                        key={method.id}
                        type="button"
                        onClick={() => {
                          setSelectedMethod(method.id);
                          setShowReceipt(false);
                        }}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-[20px] border p-3 text-right transition-all duration-300 hover:-translate-y-0.5",
                          isActive ? "border-violet-300 bg-violet-50 shadow-[0_12px_28px_rgba(124,58,237,0.10)]" : "border-violet-100 bg-white hover:bg-violet-50/60",
                        )}
                      >
                        <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl", tone.soft, tone.text)}>
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-black text-slate-800">{method.title}</span>
                          <span className="mt-1 block text-xs font-bold leading-5 text-slate-500">{method.description}</span>
                        </span>
                        <span className={cn("h-3 w-3 shrink-0 rounded-full ring-4", isActive ? "bg-violet-700 ring-violet-100" : "bg-slate-200 ring-slate-50")} />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid gap-3 rounded-[26px] border border-violet-100 bg-white/86 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <p className="text-xs font-black text-slate-400">مبلغ قابل پرداخت</p>
                <p className="mt-1 truncate text-2xl font-black text-violet-700">{payableAmount}</p>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">روش انتخابی: {selectedMethodInfo.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowReceipt(true)}
                className="group relative min-h-[54px] overflow-hidden rounded-[20px] bg-gradient-to-l from-violet-700 to-purple-500 px-6 text-sm font-black text-white shadow-[0_18px_38px_rgba(124,58,237,0.22)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_48px_rgba(124,58,237,0.30)]"
              >
                <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.24),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-130%] group-hover:opacity-100" />
                <span className="relative inline-flex items-center gap-2">
                  انتقال به پرداخت
                  <ArrowLeft className="h-4 w-4" />
                </span>
              </button>
            </div>
          </div>
        </div>

        <aside className="flex flex-col gap-4 rounded-[30px] border border-violet-100 bg-white p-4 text-right shadow-[0_18px_46px_rgba(124,58,237,0.06)]">
          <div className="rounded-[26px] bg-slate-950 p-4 text-white">
            <div className="flex items-center justify-between gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/12 text-white">
                <WalletCards className="h-5 w-5" />
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-black text-white/80">موجودی فعلی</span>
            </div>
            <p className="mt-5 text-2xl font-black">۲,۴۵۰,۰۰۰ تومان</p>
            <p className="mt-1 text-xs font-bold leading-6 text-white/62">پس از واریز، موجودی قابل مصرف داخل رواج افزایش می‌یابد.</p>
          </div>

          <div className="space-y-3">
            {[
              { title: "قابل برداشت نیست", desc: "اعتبار کاربر عادی فقط داخل رواج مصرف می‌شود.", icon: LockKeyhole, tone: "orange" as Tone },
              { title: "رسید خودکار", desc: "برای هر واریز، رسید و شماره پیگیری ساخته می‌شود.", icon: ClipboardList, tone: "violet" as Tone },
              { title: "مصرف در پرداخت", desc: "در خرید، حمایت اولیه و پیش‌دسترسی قابل استفاده است.", icon: CreditCard, tone: "emerald" as Tone },
            ].map((item) => {
              const Icon = item.icon;
              const tone = toneClasses[item.tone];
              return (
                <div key={item.title} className="flex gap-3 rounded-[22px] border border-violet-100 bg-violet-50/35 p-3">
                  <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl", tone.soft, tone.text)}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <p className="text-sm font-black text-slate-800">{item.title}</p>
                    <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {showReceipt ? (
            <div className="dashboard-panel-enter rounded-[24px] border border-emerald-100 bg-emerald-50 p-4">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-emerald-500 text-white">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-black text-emerald-800">درخواست واریز آماده شد</p>
                  <p className="mt-1 text-xs font-bold leading-6 text-emerald-700">مبلغ {payableAmount} با شماره پیگیری RWJ-DEP-2841 برای ارسال به درگاه آماده است.</p>
                  <button type="button" className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-white px-3 py-2 text-xs font-black text-emerald-700 transition hover:bg-emerald-100">
                    <Copy className="h-4 w-4" />
                    کپی شماره پیگیری
                  </button>
                </div>
              </div>
            </div>
          ) : null}
        </aside>
      </div>
    </section>
  );
}


function WalletDepositPagePanel({
  onBack,
  onGoPayments,
}: {
  onBack: () => void;
  onGoPayments: () => void;
}) {
  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="خرید و مالی / کیف پول"
        title="واریز اعتبار"
        subtitle="این یک نمای مستقل داخل همان بخش خرید و مالی است؛ کاربر مبلغ را انتخاب می‌کند، روش واریز را می‌زند و بعد به پرداخت منتقل می‌شود."
        icon={WalletCards}
        primaryAction="بازگشت به کیف پول"
        primaryIcon={ArrowLeft}
        onPrimaryAction={onBack}
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "موجودی فعلی", value: "۲,۴۵۰,۰۰۰", detail: "تومان اعتبار قابل استفاده", icon: WalletCards, tone: "violet" as Tone },
          { label: "حداقل واریز", value: "۱۰۰,۰۰۰", detail: "تومان", icon: Coins, tone: "emerald" as Tone },
          { label: "روش فعال", value: "۳", detail: "درگاه، کارت، کد هدیه", icon: CreditCard, tone: "sky" as Tone },
          { label: "رسید واریز", value: "خودکار", detail: "ثبت در تراکنش‌ها", icon: ClipboardList, tone: "orange" as Tone },
        ].map((item) => {
          const Icon = item.icon;
          const tone = toneClasses[item.tone];
          return (
            <article key={item.label} className="dashboard-card p-4 text-right transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_22px_60px_rgba(76,29,149,0.08)]">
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
      </section>

      <WalletDepositSystem />

      <section className="dashboard-card p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
          <div className="min-w-0 text-right">
            <span className="inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-black text-violet-700">
              <ClipboardList className="h-4 w-4" />
              پیگیری بعد از واریز
            </span>
            <h3 className="mt-3 text-lg font-black text-slate-950">بعد از پرداخت موفق، رسید در تراکنش‌ها ثبت می‌شود</h3>
            <p className="mt-1 text-sm font-bold leading-7 text-slate-500">برای پیگیری شماره پرداخت، وضعیت واریز یا رسیدها می‌توانی مستقیم به صفحه تراکنش‌ها و رسیدها بروی.</p>
          </div>
          <button
            type="button"
            onClick={onGoPayments}
            className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-violet-50 px-5 text-sm font-black text-violet-700 transition hover:-translate-y-0.5 hover:bg-violet-100"
          >
            تراکنش‌ها و رسیدها
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  );
}

function WalletCreditSummaryPanel({
  onDeposit,
}: {
  onDeposit: () => void;
}) {
  return (
    <section className="dashboard-card overflow-hidden p-4 sm:p-5">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-stretch">
        <div className="relative overflow-hidden rounded-[30px] bg-gradient-to-l from-[#5B21B6] via-[#7C3AED] to-[#A855F7] p-5 text-white shadow-[0_22px_60px_rgba(124,58,237,0.22)]">
          <span className="absolute inset-0 bg-[radial-gradient(circle_at_20%_15%,rgba(255,255,255,0.25),transparent_34%),linear-gradient(110deg,transparent,rgba(255,255,255,0.18),transparent)]" />
          <div className="relative grid gap-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/14 px-3 py-1.5 text-[11px] font-black text-white/80">
                <WalletCards className="h-4 w-4" />
                موجودی فعلی
              </span>
              <p className="mt-4 text-3xl font-black tracking-tight sm:text-4xl">۲,۴۵۰,۰۰۰ تومان</p>
              <p className="mt-2 max-w-xl text-sm font-bold leading-7 text-white/72">اعتبار داخلی قابل مصرف برای خرید، حمایت اولیه و پیش‌دسترسی داخل رواج.</p>
            </div>

            <button
              type="button"
              onClick={onDeposit}
              className="group relative inline-flex min-h-[54px] w-full items-center justify-center gap-2 overflow-hidden rounded-[20px] bg-white px-5 text-sm font-black text-violet-700 shadow-[0_18px_42px_rgba(49,46,129,0.22)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-50 md:w-auto"
            >
              <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(124,58,237,0.12),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-130%] group-hover:opacity-100" />
              <Plus className="relative h-4 w-4" />
              <span className="relative">واریز اعتبار</span>
            </button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
          {[
            { title: "غیرقابل برداشت", desc: "برای کاربر عادی فقط داخل رواج مصرف می‌شود.", icon: LockKeyhole, tone: "orange" as Tone },
            { title: "رسید خودکار", desc: "بعد از پرداخت موفق، رسید و شماره پیگیری ثبت می‌شود.", icon: ClipboardList, tone: "violet" as Tone },
            { title: "مصرف سریع", desc: "در پرداخت بعدی می‌توان از اعتبار استفاده کرد.", icon: CreditCard, tone: "emerald" as Tone },
          ].map((item) => {
            const Icon = item.icon;
            const tone = toneClasses[item.tone];
            return (
              <div key={item.title} className="flex items-start gap-3 rounded-[22px] border border-violet-100 bg-violet-50/35 p-3 text-right transition hover:-translate-y-0.5 hover:bg-violet-50">
                <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl", tone.soft, tone.text)}>
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-black text-slate-800">{item.title}</p>
                  <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{item.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function RavajCreditDashboardPanel({
  onDeposit,
}: {
  onDeposit: () => void;
}) {
  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="خرید و مالی"
        title="کیف پول / اعتبار رواج"
        subtitle="اعتبار رواج اعتبار داخلی قابل مصرف است؛ کاربر می‌تواند موجودی را افزایش دهد، اما این اعتبار برای کاربر عادی برداشت‌پذیر نیست."
        icon={WalletCards}
        primaryAction="واریز اعتبار"
        primaryIcon={Plus}
        onPrimaryAction={onDeposit}
      />

      <WalletCreditSummaryPanel onDeposit={onDeposit} />

      <DashboardMetricCards
        items={[
          { label: "اعتبار قابل استفاده", value: "۳۵۰,۰۰۰", detail: "تومان برای خرید یا حمایت", icon: WalletCards, tone: "violet" },
          { label: "اعتبار هدیه", value: "۱۲۰,۰۰۰", detail: "دارای تاریخ انقضا", icon: Gift, tone: "emerald" },
          { label: "در انتظار برگشت", value: "۰", detail: "درخواست فعال ندارد", icon: ShieldCheck, tone: "sky" },
          { label: "مصرف ماه جاری", value: "۱۸۰,۰۰۰", detail: "تومان", icon: Coins, tone: "orange" },
        ]}
      />

      <CompactActionStrip
        title="اقدام‌های اعتبار"
        subtitle="مسیر واریز، مصرف اعتبار، قوانین و گزارش تراکنش‌ها از همین بخش در دسترس است."
        icon={WalletCards}
        items={[
          { title: "واریز به اعتبار رواج", context: "کیف پول", meta: "درگاه پرداخت امن", status: "واریز", tone: "violet", icon: Plus, action: "شروع" },
          { title: "استفاده از اعتبار در پرداخت بعدی", context: "اعتبار رواج", meta: "قابل مصرف داخل رواج", status: "مصرفی", tone: "emerald", icon: WalletCards, action: "استفاده" },
          { title: "شرایط اعتبار هدیه را ببین", context: "قوانین مصرف", meta: "غیرقابل برداشت", status: "شفافیت", tone: "sky", icon: HelpCircle, action: "مشاهده" },
          { title: "تراکنش‌های اعتبار", context: "گزارش مالی", meta: "خرید، حمایت، پاداش، واریز", status: "گزارش", tone: "orange", icon: ClipboardList, action: "مشاهده" },
        ]}
      />

      <SectionShell
        title="جزئیات اعتبار"
        subtitle="هر ردیف باید نوع اعتبار، محدودیت مصرف، تاریخ انقضا و آیتم مرتبط داشته باشد."
        icon={Coins}
      >
        <StatusList
          items={[
            { title: "واریز آنلاین به اعتبار", description: "پس از پرداخت موفق، اعتبار قابل استفاده فوراً افزایش می‌یابد و رسید ساخته می‌شود.", status: "فعال", tone: "violet", icon: CreditCard },
            { title: "اعتبار هدیه ثبت‌نام", description: "۱۲۰,۰۰۰ تومان · مصرف تا ۳۰ خرداد", status: "فعال", tone: "emerald", icon: Gift },
            { title: "اعتبار بازگشتی کمپین", description: "در صورت تأیید refund به اعتبار داخلی تبدیل می‌شود.", status: "قانون", tone: "sky", icon: ShieldCheck },
            { title: "مصرف در حمایت اولیه", description: "اعتبار فقط در خرید، حمایت اولیه یا پیش‌دسترسی داخل رواج مصرف می‌شود.", status: "مصرفی", tone: "violet", icon: Heart },
          ]}
        />
      </SectionShell>
    </div>
  );
}


function RefundsDashboardPanel() {
  return (
    <SpecDashboardPanel
      eyebrow="خرید و مالی"
      title="بازگشت وجه"
      subtitle="ثبت و پیگیری درخواست refund برای پرداخت‌های مشمول، متصل به قوانین همان خرید یا کمپین."
      icon={ShieldCheck}
      primaryAction="ثبت درخواست بازگشت وجه"
      metrics={[
        { label: "درخواست فعال", value: "۰", detail: "فعلاً موردی نیست", icon: ShieldCheck, tone: "emerald" },
        { label: "قابل ثبت", value: "۲", detail: "پرداخت مشمول بررسی", icon: ClipboardList, tone: "sky" },
        { label: "بسته‌شده", value: "۱", detail: "نتیجه اعلام شده", icon: CheckCircle2, tone: "violet" },
        { label: "میانگین بررسی", value: "۴۸ساعت", detail: "وابسته به مدارک", icon: CalendarCheck, tone: "orange" },
      ]}
      actionsTitle="مسیرهای سریع refund"
      actionsSubtitle="درخواست باید دلیل، مبلغ، آیتم مرتبط، توضیح و فایل پیوست داشته باشد."
      actionsIcon={ShieldCheck}
      actions={[
        { title: "بررسی مشمول بودن پرداخت", context: "قوانین کمپین", meta: "قبل از ثبت درخواست", status: "قانون", tone: "sky", icon: HelpCircle, action: "بررسی" },
        { title: "افزودن توضیح یا فایل", context: "درخواست باز", meta: "برای سرعت بررسی", status: "مدرک", tone: "orange", icon: UploadCloud, action: "افزودن" },
        { title: "باز کردن تیکت مرتبط", context: "پشتیبانی", meta: "در صورت اختلاف", status: "تیکت", tone: "violet", icon: Ticket, action: "باز کردن" },
      ]}
      listTitle="وضعیت درخواست‌ها"
      listSubtitle="ثبت‌شده، در حال بررسی، نیازمند پاسخ، تأیید، رد، پرداخت‌شده و بسته‌شده."
      listIcon={ClipboardList}
      statuses={[
        { title: "درخواست کلاس آنلاین بیان", description: "نتیجه بررسی اعلام شد و پرونده بسته شد.", status: "بسته‌شده", tone: "emerald", icon: CheckCircle2 },
        { title: "حمایت ابزار مدیریت سفارش", description: "طبق قوانین کمپین تا قبل از تحویل پاداش قابل بررسی است.", status: "قابل ثبت", tone: "sky", icon: Heart },
        { title: "اپلیکیشن فروشگاهی", description: "پاداش فعال شده و refund فقط با ثبت تیکت بررسی می‌شود.", status: "نیازمند تیکت", tone: "orange", icon: Gift },
      ]}
    />
  );
}

function CreatorOverviewDashboardPanel() {
  return (
    <SpecDashboardPanel
      eyebrow="مرکز سازنده"
      title="نمای کلی سازنده"
      subtitle="مرکز کنترل محصولات، ایده‌ها، کمپین‌ها، پیام‌ها، آمار، درآمد و احراز داخل همان حساب واحد."
      icon={LayoutGrid}
      primaryAction="+ ایجاد جدید"
      metrics={[
        { label: "محصول فعال", value: "۲", detail: "۱ نیازمند اصلاح", icon: Box, tone: "violet" },
        { label: "ایده در بررسی", value: "۱", detail: "آماده کمپین", icon: Lightbulb, tone: "orange" },
        { label: "کمپین فعال", value: "۱", detail: "۷۴٪ هدف", icon: Heart, tone: "rose" },
        { label: "پیام بی‌پاسخ", value: "۲", detail: "نیازمند پاسخ سریع", icon: Inbox, tone: "sky" },
      ]}
      actionsTitle="کارهای فوری سازنده"
      actionsSubtitle="اولویت با پیام بی‌پاسخ، آپدیت کمپین، پاداش و احراز است."
      actionsIcon={Target}
      actions={[
        { title: "آپدیت کمپین منتشر کن", context: "کمپین ابزار مدیریت سفارش", meta: "۳ روز از آخرین گزارش گذشته", status: "فوری", tone: "orange", icon: Bell, action: "انتشار" },
        { title: "۲ پیام حامی را پاسخ بده", context: "پیام‌های سازنده", meta: "زمان پاسخ روی اعتماد اثر دارد", status: "پاسخ", tone: "violet", icon: MessageCircle, action: "پاسخ" },
        { title: "احراز هویت ناقص است", context: "درآمد و تسویه", meta: "برای تسویه لازم است", status: "ناقص", tone: "sky", icon: ShieldCheck, action: "تکمیل" },
      ]}
      listTitle="وضعیت عملیات سازنده"
      listSubtitle="برای کاربر غیرسازنده این بخش باید دعوت به شروع محصول یا ایده نشان دهد."
      listIcon={LayoutGrid}
      statuses={[
        { title: "محصول ابزار مدیریت سفارش", description: "منتشر شده · ۱۸ درخواست اطلاعات · ۲ پیام بی‌پاسخ", status: "فعال", tone: "violet", icon: Box },
        { title: "ایده ربات حسابداری سبز", description: "۴۸ علاقه‌مند و ۹ تستر اولیه دارد.", status: "اعتبارسنجی", tone: "emerald", icon: Lightbulb },
        { title: "کمپین اپلیکیشن فروشگاهی", description: "پاداش نقره‌ای نیازمند شفاف‌سازی زمان فعال‌سازی است.", status: "نیازمند اقدام", tone: "orange", icon: Heart },
      ]}
    />
  );
}

function CreatorCampaignsDashboardPanel() {
  return (
    <SpecDashboardPanel
      eyebrow="مرکز سازنده"
      title="کمپین‌های من"
      subtitle="مدیریت کمپین‌های حمایت اولیه و پیش‌دسترسی، هدف مالی، پاداش، حامیان، تیکت‌ها و تسویه."
      icon={Heart}
      primaryAction="درخواست ساخت کمپین"
      metrics={[
        { label: "کمپین فعال", value: "۱", detail: "در حال جذب حمایت", icon: Heart, tone: "rose" },
        { label: "مبلغ جذب‌شده", value: "۸۹۲,۰۰۰", detail: "تومان", icon: WalletCards, tone: "emerald" },
        { label: "حامیان", value: "۳۵۲", detail: "۱۲ نفر امروز", icon: Users, tone: "violet" },
        { label: "پاداش نیازمند اقدام", value: "۱", detail: "زمان تحویل مبهم", icon: Gift, tone: "orange" },
      ]}
      actionsTitle="هشدارهای کمپین"
      actionsSubtitle="تأخیر، پاداش فعال نشده، refund، پیام بی‌پاسخ و هشدار ادمین باید برجسته شوند."
      actionsIcon={Bell}
      actions={[
        { title: "انتشار آپدیت ساخت", context: "ابزار مدیریت سفارش", meta: "آخرین آپدیت ۳ روز قبل", status: "فوری", tone: "orange", icon: Bell, action: "انتشار" },
        { title: "مدیریت پاداش‌ها", context: "پاداش نقره‌ای", meta: "زمان فعال‌سازی ناقص", status: "مهم", tone: "violet", icon: Gift, action: "ویرایش" },
        { title: "مشاهده حامیان", context: "۳۵۲ همراه", meta: "برای پیام گروهی", status: "حامیان", tone: "sky", icon: Users, action: "مشاهده" },
      ]}
      listTitle="لیست کمپین‌ها"
      listSubtitle="پیش‌نویس، در بررسی، تأییدشده، جذب حمایت، موفق، ناموفق، در ساخت، تأخیر و بسته‌شده."
      listIcon={Heart}
      statuses={[
        { title: "کمپین ابزار مدیریت سفارش", description: "هدف ۱,۲۰۰,۰۰۰ تومان · ۷۴٪ تکمیل · ۱۲ روز مانده", status: "در حال جذب", tone: "violet", icon: Heart },
        { title: "پیش‌دسترسی آموزش بیان", description: "پاداش‌ها کامل نیست و نیاز به اصلاح دارد.", status: "پیش‌نویس", tone: "orange", icon: Gift },
        { title: "نسخه آزمایشی ربات حسابداری", description: "در انتظار بررسی ادمین برای شروع کمپین.", status: "در بررسی", tone: "sky", icon: ShieldCheck },
      ]}
    />
  );
}

function CreatorMessagesDashboardPanel() {
  return (
    <SpecDashboardPanel
      eyebrow="مرکز سازنده"
      title="پیام‌های سازنده"
      subtitle="نمای عملیاتی پیام‌هایی که کاربر باید به‌عنوان سازنده پاسخ دهد؛ جدا از Inbox عمومی اما قابل همگام‌سازی با آن."
      icon={Inbox}
      metrics={[
        { label: "بی‌پاسخ", value: "۲", detail: "نیازمند پاسخ من", icon: MessageCircle, tone: "violet" },
        { label: "کمپین", value: "۳", detail: "سوال حامیان", icon: Heart, tone: "rose" },
        { label: "محصول", value: "۴", detail: "درخواست اطلاعات", icon: Box, tone: "sky" },
        { label: "رضایت", value: "۸۸٪", detail: "از پاسخ‌های اخیر", icon: Star, tone: "emerald" },
      ]}
      actionsTitle="پیام‌های نیازمند پاسخ"
      actionsSubtitle="فیلترها شامل محصول، ایده، کمپین، پاداش، شکایت و عمومی هستند."
      actionsIcon={MessageCircle}
      actions={[
        { title: "زمان تحویل پاداش چه زمانی است؟", context: "کمپین ابزار مدیریت سفارش", meta: "۱ ساعت پیش", status: "بی‌پاسخ", tone: "orange", icon: MessageCircle, action: "پاسخ" },
        { title: "درخواست دموی محصول", context: "محصول SaaS سفارش", meta: "۲ ساعت پیش", status: "فروش", tone: "violet", icon: Box, action: "ارسال" },
        { title: "گزارش مشکل پاداش", context: "اپلیکیشن فروشگاهی", meta: "ارجاع به پشتیبانی", status: "پاداش", tone: "sky", icon: Gift, action: "بررسی" },
      ]}
      listTitle="صف پیام‌های عملیاتی"
      listSubtitle="وضعیت‌ها: در انتظار پاسخ من، در انتظار طرف مقابل، پاسخ داده شد، بسته شد، گزارش‌شده."
      listIcon={Inbox}
      statuses={[
        { title: "سارا محمدی", description: "سوال درباره زمان تحویل نسخه آزمایشی.", status: "پاسخ من", tone: "orange", icon: User },
        { title: "مهدی کاظمی", description: "درخواست اطلاعات قیمت محصول.", status: "در انتظار من", tone: "violet", icon: MessageCircle },
        { title: "تیم پشتیبانی", description: "یک شکایت مربوط به پاداش نیازمند توضیح سازنده است.", status: "ارجاع", tone: "sky", icon: LifeBuoy },
      ]}
    />
  );
}

function CreatorAnalyticsDashboardPanel() {
  return (
    <SpecDashboardPanel
      eyebrow="مرکز سازنده"
      title="آمار ساده"
      subtitle="آمار MVP باید ساده و قابل فهم باشد: بازدید، ذخیره، دنبال‌کننده، می‌خرم، استفاده می‌کنم، پیام، حمایت و refund."
      icon={TrendingUp}
      metrics={[
        { label: "بازدید", value: "۲,۴۰۰", detail: "محصول و کمپین", icon: TrendingUp, tone: "violet" },
        { label: "ذخیره", value: "۳۱۸", detail: "علاقه متوسط", icon: Bookmark, tone: "sky" },
        { label: "دنبال‌کننده", value: "۴۸۰", detail: "تقاضای پایدار", icon: Star, tone: "emerald" },
        { label: "نرخ refund", value: "۰٪", detail: "ریسک پایین", icon: ShieldCheck, tone: "orange" },
      ]}
      actionsTitle="سیگنال‌های مهم"
      actionsSubtitle="تمرکز روی فهم جذابیت اولیه و ریسک اعتماد، نه گزارش تحلیلی سنگین."
      actionsIcon={Target}
      actions={[
        { title: "می‌خرم افزایش یافته", context: "ابزار مدیریت سفارش", meta: "+۱۲٪ نسبت به هفته قبل", status: "سیگنال خرید", tone: "emerald", icon: Target, action: "جزئیات" },
        { title: "پیام‌ها زیاد شده", context: "محصول SaaS", meta: "ابهام قیمت و تحویل", status: "ابهام", tone: "orange", icon: MessageCircle, action: "بررسی" },
        { title: "ذخیره‌ها رو به رشد", context: "ربات حسابداری", meta: "علاقه متوسط اما پایدار", status: "رشد", tone: "violet", icon: Bookmark, action: "مشاهده" },
      ]}
      listTitle="شاخص‌های قابل مشاهده"
      listSubtitle="هر شاخص باید تعریف ساده و کاربرد مستقیم در تصمیم سازنده داشته باشد."
      listIcon={TrendingUp}
      statuses={[
        { title: "بازدید", description: "تعداد بازدید محصول، ایده یا کمپین برای فهم جذابیت اولیه.", status: "۲,۴۰۰", tone: "violet", icon: TrendingUp },
        { title: "می‌خرم", description: "واکنش خرید احتمالی و سیگنال تجاری.", status: "۷۶", tone: "emerald", icon: Target },
        { title: "پیام", description: "سوال‌ها و گفت‌وگوها برای تشخیص علاقه جدی یا ابهام.", status: "۲۲", tone: "sky", icon: MessageCircle },
      ]}
    />
  );
}

function CreatorSettlementDashboardPanel() {
  return (
    <SpecDashboardPanel
      eyebrow="مرکز سازنده"
      title="درآمد و تسویه"
      subtitle="درآمد سازنده فقط بعد از احراز، تحویل پاداش و کنترل ریسک کامل نمایش و تسویه می‌شود."
      icon={Coins}
      metrics={[
        { label: "درآمد کل", value: "۸۹۲,۰۰۰", detail: "تومان جذب‌شده", icon: Coins, tone: "emerald" },
        { label: "قابل تسویه", value: "۰", detail: "احراز ناقص است", icon: WalletCards, tone: "orange" },
        { label: "در انتظار تحویل", value: "۸۹۲,۰۰۰", detail: "پاداش باید تحویل شود", icon: Gift, tone: "violet" },
        { label: "مسدود شکایت", value: "۰", detail: "پرونده فعال نیست", icon: ShieldCheck, tone: "sky" },
      ]}
      actionsTitle="شرط‌های تسویه"
      actionsSubtitle="برای جلوگیری از ابهام، درآمد و تسویه از اعتبار کاربر عادی جدا شده است."
      actionsIcon={ShieldCheck}
      actions={[
        { title: "تکمیل احراز هویت", context: "شرط تسویه", meta: "اطلاعات بانکی ناقص است", status: "لازم", tone: "orange", icon: ShieldCheck, action: "تکمیل" },
        { title: "تحویل پاداش‌ها", context: "کمپین فعال", meta: "قبل از تسویه بررسی می‌شود", status: "کنترل", tone: "violet", icon: Gift, action: "مدیریت" },
        { title: "مشاهده سهم رواج", context: "گزارش مالی", meta: "شفافیت مبلغ قابل تسویه", status: "گزارش", tone: "sky", icon: ClipboardList, action: "مشاهده" },
      ]}
      listTitle="ردیف‌های درآمد"
      listSubtitle="کمپین/محصول، مبلغ جذب‌شده، سهم رواج، refund، قابل تسویه و وضعیت تحویل."
      listIcon={Coins}
      statuses={[
        { title: "کمپین ابزار مدیریت سفارش", description: "۸۹۲,۰۰۰ تومان · پاداش در انتظار تحویل", status: "در انتظار", tone: "violet", icon: Heart },
        { title: "محصول SaaS سفارش", description: "درآمد مستقیم هنوز در MVP فعال نیست.", status: "غیرفعال MVP", tone: "sky", icon: Box },
        { title: "تسویه قبلی", description: "تسویه‌ای برای این حساب ثبت نشده است.", status: "خالی", tone: "slate", icon: WalletCards },
      ]}
    />
  );
}

function CreatorVerificationDashboardPanel() {
  return (
    <SpecDashboardPanel
      eyebrow="مرکز سازنده"
      title="احراز هویت سازنده"
      subtitle="بدون احراز کامل، فعال‌سازی کمپین پولی و تسویه نباید ممکن باشد."
      icon={ShieldCheck}
      primaryAction="ادامه احراز"
      metrics={[
        { label: "پیشرفت احراز", value: "۴۵٪", detail: "۳ مرحله باقی‌مانده", icon: ShieldCheck, tone: "orange" },
        { label: "موبایل", value: "تأیید", detail: "شماره معتبر", icon: Phone, tone: "emerald" },
        { label: "ایمیل", value: "تأیید", detail: "ایمیل فعال", icon: Mail, tone: "sky" },
        { label: "بانکی", value: "ناقص", detail: "شبا لازم است", icon: CreditCard, tone: "violet" },
      ]}
      actionsTitle="مراحل باقی‌مانده"
      actionsSubtitle="موبایل، ایمیل، هویت، بانکی، آدرس، مدارک، قرارداد و بررسی ادمین."
      actionsIcon={ShieldCheck}
      actions={[
        { title: "اطلاعات هویتی را کامل کن", context: "کد ملی / شناسه", meta: "برای کمپین پولی", status: "ناقص", tone: "orange", icon: User, action: "تکمیل" },
        { title: "شماره شبا را ثبت کن", context: "اطلاعات بانکی", meta: "تطابق با صاحب حساب", status: "لازم", tone: "violet", icon: CreditCard, action: "ثبت" },
        { title: "پذیرش قرارداد", context: "قوانین سازنده", meta: "قبل از فعال‌سازی", status: "در انتظار", tone: "sky", icon: ClipboardList, action: "مشاهده" },
      ]}
      listTitle="وضعیت مراحل احراز"
      listSubtitle="شروع نشده، ناقص، در انتظار بررسی، تأیید، رد، نیازمند اصلاح و تعلیق."
      listIcon={ShieldCheck}
      statuses={[
        { title: "تأیید موبایل", description: "شماره موبایل تأیید شده است.", status: "تأیید", tone: "emerald", icon: Phone },
        { title: "اطلاعات بانکی", description: "نام صاحب حساب، شماره شبا، بانک و تطابق کد ملی لازم است.", status: "ناقص", tone: "orange", icon: CreditCard },
        { title: "بررسی ادمین", description: "بعد از تکمیل مدارک وارد صف بررسی می‌شود.", status: "در انتظار", tone: "sky", icon: ShieldCheck },
      ]}
    />
  );
}

function TrustReportDashboardPanel() {
  return (
    <SpecDashboardPanel
      eyebrow="پشتیبانی و اعتماد"
      title="گزارش تخلف"
      subtitle="گزارش محتوای نامناسب، ادعای گمراه‌کننده، مشکل سازنده، کمپین، پیام یا پاداش با شماره پیگیری."
      icon={ShieldCheck}
      primaryAction="ثبت گزارش تخلف"
      metrics={[
        { label: "گزارش فعال", value: "۰", detail: "پرونده باز ندارد", icon: ShieldCheck, tone: "emerald" },
        { label: "قابل پیگیری", value: "۱", detail: "گزارش بسته‌شده", icon: Ticket, tone: "violet" },
        { label: "میانگین بررسی", value: "۲۴ساعت", detail: "برای گزارش‌های مهم", icon: CalendarCheck, tone: "sky" },
        { label: "همگام با ادمین", value: "فعال", detail: "ارسال به پنل ادمین", icon: Settings, tone: "orange" },
      ]}
      actionsTitle="نوع گزارش"
      actionsSubtitle="محصول، نیاز، ایده، کمپین، پیام، سازنده یا پاداش."
      actionsIcon={ShieldCheck}
      actions={[
        { title: "گزارش محصول", context: "محتوا یا ادعا", meta: "برای اطلاعات گمراه‌کننده", status: "محصول", tone: "violet", icon: Box, action: "ثبت" },
        { title: "گزارش کمپین", context: "پاداش یا تحویل", meta: "برای ریسک اعتماد", status: "کمپین", tone: "orange", icon: Heart, action: "ثبت" },
        { title: "گزارش پیام", context: "گفت‌وگو", meta: "برای سوءاستفاده یا اسپم", status: "پیام", tone: "sky", icon: MessageCircle, action: "ثبت" },
      ]}
      listTitle="گزارش‌های اخیر"
      listSubtitle="پس از ثبت باید شماره پیگیری نمایش داده شود و به پنل ادمین ارسال شود."
      listIcon={Ticket}
      statuses={[
        { title: "گزارش کمپین نمونه", description: "شماره پیگیری RVJ-RP-1042 · نتیجه اعلام شده است.", status: "بسته‌شده", tone: "emerald", icon: CheckCircle2 },
        { title: "راهنمای گزارش", description: "آیتم مرتبط، دلیل، توضیح و فایل پیوست قابل ثبت است.", status: "راهنما", tone: "sky", icon: HelpCircle },
        { title: "گزارش فوری", description: "برای موارد مالی یا تخلف جدی، همزمان تیکت پشتیبانی ساخته می‌شود.", status: "اعتماد", tone: "orange", icon: ShieldCheck },
      ]}
    />
  );
}

function PaymentRulesDashboardPanel() {
  return (
    <SpecDashboardPanel
      eyebrow="پشتیبانی و اعتماد"
      title="قوانین پرداخت"
      subtitle="قوانین خرید، حمایت اولیه، پاداش مصرفی، بازگشت وجه، تأخیر، عدم تحویل و اختلاف با زبان شفاف و بدون ادبیات سرمایه‌گذاری."
      icon={ClipboardList}
      metrics={[
        { label: "خرید", value: "شفاف", detail: "رسید و قوانین پذیرفته‌شده", icon: CreditCard, tone: "violet" },
        { label: "حمایت اولیه", value: "پاداشی", detail: "نه سرمایه‌گذاری", icon: Heart, tone: "rose" },
        { label: "بازگشت وجه", value: "مشروط", detail: "طبق قوانین همان آیتم", icon: ShieldCheck, tone: "sky" },
        { label: "رسید", value: "الزامی", detail: "برای هر پرداخت", icon: ClipboardList, tone: "emerald" },
      ]}
      actionsTitle="دسترسی سریع قوانین"
      actionsSubtitle="قوانین در سایدبار، صفحه پرداخت، رسید و کمپین باید قابل دسترس باشند."
      actionsIcon={HelpCircle}
      actions={[
        { title: "قانون پاداش مصرفی", context: "حمایت اولیه", meta: "بدون وعده سود مالی", status: "مهم", tone: "orange", icon: Gift, action: "خواندن" },
        { title: "قانون تأخیر و عدم تحویل", context: "کمپین", meta: "مسیر تیکت و refund", status: "اعتماد", tone: "sky", icon: ShieldCheck, action: "خواندن" },
        { title: "قانون اعتبار رواج", context: "اعتبار داخلی", meta: "غیرقابل برداشت برای کاربر عادی", status: "MVP", tone: "violet", icon: WalletCards, action: "خواندن" },
      ]}
      listTitle="خلاصه قوانین کلیدی"
      listSubtitle="متن‌ها باید کوتاه، دقیق و قابل فهم برای کاربر عمومی باشند."
      listIcon={ClipboardList}
      statuses={[
        { title: "اعتبار رواج", description: "برای کاربر عادی قابل برداشت نیست و فقط داخل رواج مصرف می‌شود.", status: "داخلی", tone: "violet", icon: WalletCards },
        { title: "پاداش حمایت", description: "پاداش‌ها مصرفی هستند؛ تخفیف، دسترسی، اعتبار خرید یا نشان.", status: "مصرفی", tone: "emerald", icon: Gift },
        { title: "رسید پرداخت", description: "هر پرداخت باید شماره پیگیری، وضعیت و قوانین پذیرفته‌شده داشته باشد.", status: "الزامی", tone: "sky", icon: CreditCard },
      ]}
    />
  );
}

function HelpCenterDashboardPanel() {
  return (
    <SpecDashboardPanel
      eyebrow="پشتیبانی و اعتماد"
      title="راهنما"
      subtitle="مرکز راهنمای کوتاه برای پرداخت، پاداش، احراز، کمپین، تیکت و حساب کاربری."
      icon={HelpCircle}
      metrics={[
        { label: "مقالات کوتاه", value: "۱۲", detail: "برای MVP", icon: HelpCircle, tone: "violet" },
        { label: "موضوع مالی", value: "۵", detail: "پرداخت و refund", icon: WalletCards, tone: "emerald" },
        { label: "موضوع سازنده", value: "۴", detail: "کمپین و احراز", icon: LayoutGrid, tone: "orange" },
        { label: "مسیر تیکت", value: "فعال", detail: "در همه مقاله‌ها", icon: Ticket, tone: "sky" },
      ]}
      actionsTitle="موضوعات پرتکرار"
      actionsSubtitle="جستجو در راهنما و رفتن به ثبت تیکت باید کنار هم باشند."
      actionsIcon={Search}
      actions={[
        { title: "پاداش کی فعال می‌شود؟", context: "پاداش‌ها", meta: "بعد از موفقیت یا زمان‌بندی سازنده", status: "FAQ", tone: "emerald", icon: Gift, action: "خواندن" },
        { title: "برای مشکل پرداخت چه کنم؟", context: "پرداخت", meta: "شماره پیگیری و رسید لازم است", status: "مالی", tone: "violet", icon: CreditCard, action: "خواندن" },
        { title: "احراز سازنده چرا لازم است؟", context: "سازنده", meta: "برای کمپین پولی و تسویه", status: "اعتماد", tone: "orange", icon: ShieldCheck, action: "خواندن" },
      ]}
      listTitle="راهنمای سریع"
      listSubtitle="هر راهنما باید به صفحه مرتبط و در صورت نیاز به ثبت تیکت وصل شود."
      listIcon={HelpCircle}
      statuses={[
        { title: "پرداخت ناموفق", description: "پرداخت دوباره، مشاهده وضعیت و ثبت تیکت از همین مسیر.", status: "مالی", tone: "violet", icon: CreditCard },
        { title: "درخواست بازگشت وجه", description: "مشمول بودن پرداخت و قوانین همان آیتم بررسی می‌شود.", status: "refund", tone: "sky", icon: ShieldCheck },
        { title: "شروع سازندگی", description: "ثبت محصول، ایده و سپس درخواست کمپین در صورت احراز.", status: "سازنده", tone: "orange", icon: LayoutGrid },
      ]}
    />
  );
}

function InterestsDashboardPanel() {
  return (
    <SpecDashboardPanel
      eyebrow="حساب کاربری"
      title="علاقه‌مندی‌ها"
      subtitle="دسته‌های محصول، نیازها و موضوعات مورد علاقه برای شخصی‌سازی خلاصه امروز و پیشنهادها."
      icon={Heart}
      primaryAction="ویرایش علاقه‌مندی‌ها"
      metrics={[
        { label: "دسته فعال", value: "۶", detail: "برای پیشنهادها", icon: LayoutGrid, tone: "violet" },
        { label: "نیازهای مورد علاقه", value: "۴", detail: "سیگنال کشف", icon: Target, tone: "orange" },
        { label: "اعلان پیشنهادی", value: "فعال", detail: "قابل تنظیم", icon: Bell, tone: "sky" },
        { label: "تکمیل پروفایل", value: "۶۵٪", detail: "نیازمند تکمیل", icon: User, tone: "emerald" },
      ]}
      actionsTitle="پیشنهادهای شخصی‌سازی"
      actionsSubtitle="این داده‌ها روی خلاصه امروز، کمپین منتخب و محصولات تازه اثر دارند."
      actionsIcon={Sparkles}
      actions={[
        { title: "دسته نرم‌افزار فروش را فعال نگه دار", context: "پیشنهادها", meta: "بیشترین تعامل اخیر", status: "پیشنهاد", tone: "violet", icon: Sparkles, action: "ذخیره" },
        { title: "موضوع آموزش آنلاین را اضافه کن", context: "علاقه جدید", meta: "براساس ذخیره‌شده‌ها", status: "جدید", tone: "sky", icon: Lightbulb, action: "افزودن" },
        { title: "اعلان کمپین‌ها را کم کن", context: "تنظیم اعلان", meta: "برای کاهش مزاحمت", status: "کنترل", tone: "orange", icon: Bell, action: "تنظیم" },
      ]}
      listTitle="موضوعات فعال"
      listSubtitle="کاربر باید بتواند پیشنهادهای غیرمرتبط را کم کند."
      listIcon={Heart}
      statuses={[
        { title: "نرم‌افزار فروش و سفارش", description: "محصولات و نیازهای مرتبط بیشتر پیشنهاد می‌شوند.", status: "فعال", tone: "violet", icon: Box },
        { title: "ابزارهای آموزشی", description: "پیشنهاد کمپین و پیش‌دسترسی آموزشی فعال است.", status: "فعال", tone: "sky", icon: Lightbulb },
        { title: "کمپین‌های سلامت", description: "اعلان فقط برای آپدیت‌های مهم فعال است.", status: "محدود", tone: "orange", icon: Bell },
      ]}
    />
  );
}

function SecurityDashboardPanel() {
  return (
    <SpecDashboardPanel
      eyebrow="حساب کاربری"
      title="امنیت"
      subtitle="موبایل، ایمیل، رمز، نشست‌های فعال و ورود دو مرحله‌ای در فاز بعد برای پایه اعتماد حساب."
      icon={LockKeyhole}
      metrics={[
        { label: "موبایل", value: "تأیید", detail: "شماره فعال", icon: Phone, tone: "emerald" },
        { label: "ایمیل", value: "تأیید", detail: "ایمیل اصلی", icon: Mail, tone: "sky" },
        { label: "رمز", value: "قوی", detail: "آخرین تغییر ۲ ماه پیش", icon: LockKeyhole, tone: "violet" },
        { label: "نشست فعال", value: "۲", detail: "وب و موبایل", icon: Globe2, tone: "orange" },
      ]}
      actionsTitle="اقدام‌های امنیتی"
      actionsSubtitle="این بخش باید ساده، واضح و بدون اصطلاحات فنی سنگین باشد."
      actionsIcon={LockKeyhole}
      actions={[
        { title: "بررسی نشست‌های فعال", context: "امنیت حساب", meta: "۲ دستگاه وارد شده", status: "کنترل", tone: "orange", icon: Globe2, action: "مشاهده" },
        { title: "تغییر رمز عبور", context: "ورود", meta: "پیشنهاد دوره‌ای", status: "پیشنهاد", tone: "violet", icon: LockKeyhole, action: "تغییر" },
        { title: "فعال‌سازی دو مرحله‌ای", context: "فاز بعد", meta: "بعد از MVP", status: "بعدی", tone: "sky", icon: ShieldCheck, action: "اطلاع" },
      ]}
      listTitle="وضعیت امنیت حساب"
      listSubtitle="هشدارهای امنیتی باید مستقیم و اقدام‌پذیر باشند."
      listIcon={ShieldCheck}
      statuses={[
        { title: "موبایل تأیید شده", description: "برای بازیابی حساب و احراز اولیه استفاده می‌شود.", status: "ایمن", tone: "emerald", icon: Phone },
        { title: "نشست مرورگر کروم", description: "آخرین فعالیت: امروز، تهران", status: "فعال", tone: "violet", icon: Globe2 },
        { title: "ورود دو مرحله‌ای", description: "برای فاز بعد برنامه‌ریزی شده است.", status: "P1", tone: "sky", icon: ShieldCheck },
      ]}
    />
  );
}

function NotificationSettingsDashboardPanel() {
  return (
    <SpecDashboardPanel
      eyebrow="حساب کاربری"
      title="تنظیمات اعلان‌ها"
      subtitle="کاربر باید بتواند اعلان‌های ایمیل، پیامک و داخل برنامه را بر اساس نوع رویداد کنترل کند."
      icon={Settings}
      metrics={[
        { label: "داخل برنامه", value: "فعال", detail: "اعلان اصلی", icon: Bell, tone: "violet" },
        { label: "ایمیل", value: "مهم‌ها", detail: "مالی و پشتیبانی", icon: Mail, tone: "sky" },
        { label: "پیامک", value: "حساس", detail: "پرداخت و احراز", icon: Phone, tone: "orange" },
        { label: "مزاحمت", value: "کم", detail: "پیشنهادهای محدود", icon: CheckCircle2, tone: "emerald" },
      ]}
      actionsTitle="کنترل سریع اعلان"
      actionsSubtitle="کاربر باید بتواند اعلان‌های غیرضروری را کم کند، بدون از دست دادن رویدادهای مهم."
      actionsIcon={Bell}
      actions={[
        { title: "اعلان مالی همیشه فعال باشد", context: "پرداخت و refund", meta: "برای اعتماد ضروری", status: "ضروری", tone: "orange", icon: CreditCard, action: "فعال" },
        { title: "اعلان پیشنهادها محدود شود", context: "پیشنهاد محصول", meta: "هفته‌ای یک‌بار", status: "کم", tone: "sky", icon: Sparkles, action: "تنظیم" },
        { title: "اعلان پیام‌ها فوری باشد", context: "گفت‌وگو", meta: "برای پاسخ سریع", status: "فوری", tone: "violet", icon: MessageCircle, action: "فعال" },
      ]}
      listTitle="کانال‌ها و نوع رویدادها"
      listSubtitle="ایمیل، پیامک و داخل برنامه باید جداگانه قابل کنترل باشند."
      listIcon={Settings}
      statuses={[
        { title: "پرداخت و مالی", description: "داخل برنامه، ایمیل و پیامک برای رخدادهای حساس فعال است.", status: "ضروری", tone: "orange", icon: WalletCards },
        { title: "پیام‌ها", description: "اعلان فوری برای پیام‌های بی‌پاسخ فعال است.", status: "فعال", tone: "violet", icon: MessageCircle },
        { title: "پیشنهادهای محتوایی", description: "فقط خلاصه هفتگی ارسال می‌شود.", status: "محدود", tone: "sky", icon: Sparkles },
      ]}
    />
  );
}

type ProductSortMode = "latest" | "needsAction" | "published" | "requests";

type ProductDashboardItem = WorkItem & {
  updatedAt: number;
  requests: number;
  priority: number;
};

function ProductsDashboardPanel() {
  const [sortMode, setSortMode] = useState<ProductSortMode>("needsAction");
  const [page, setPage] = useState(1);
  const [showAllProductTasks, setShowAllProductTasks] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductDashboardItem | null>(null);
  const perPage = 4;

  const products: ProductDashboardItem[] = [
    { title: "ابزار مدیریت سفارش اینستاگرام", subtitle: "محصول SaaS برای مدیریت پیام، سفارش و مشتری.", status: "منتشر شده", meta: "۲,۴۰۰ بازدید · ۱۸ درخواست اطلاعات", icon: Box, tone: "violet", action: "مدیریت محصول", updatedAt: 12, requests: 18, priority: 2 },
    { title: "ربات حسابداری سبز", subtitle: "محصول دیجیتال برای کسب‌وکارهای کوچک.", status: "در انتظار تأیید", meta: "ارسال شده برای بررسی ادمین", icon: PackageCheck, tone: "emerald", action: "مشاهده وضعیت", updatedAt: 9, requests: 6, priority: 3 },
    { title: "پکیج آموزش آنلاین بیان", subtitle: "محصول آموزشی با دسترسی مرحله‌ای.", status: "نیازمند اصلاح", meta: "قیمت و روش خرید ناقص است", icon: ClipboardList, tone: "orange", action: "تکمیل اطلاعات", updatedAt: 16, requests: 11, priority: 8 },
    { title: "قالب آماده صفحه محصول", subtitle: "قالب قابل استفاده برای فروشگاه‌ها و سازنده‌ها.", status: "پیش‌نویس", meta: "نیازمند تصویر اصلی و توضیح کوتاه", icon: LayoutGrid, tone: "sky", action: "ادامه ویرایش", updatedAt: 6, requests: 2, priority: 7 },
    { title: "مینی‌دوره تولید محتوا", subtitle: "محصول آموزشی کوتاه برای پیج‌های فروشگاهی.", status: "نیازمند اصلاح", meta: "ویدئوی معرفی هنوز بارگذاری نشده", icon: Sparkles, tone: "orange", action: "رفع نقص", updatedAt: 4, requests: 9, priority: 9 },
    { title: "چک‌لیست مدیریت سفارش", subtitle: "فایل دیجیتال برای نظم‌دادن به فروش روزانه.", status: "منتشر شده", meta: "۸۹۰ بازدید · ۵ درخواست اطلاعات", icon: CheckCircle2, tone: "emerald", action: "مشاهده آمار", updatedAt: 18, requests: 5, priority: 1 },
    { title: "ابزار زمان‌بندی محتوا", subtitle: "محصول نرم‌افزاری برای برنامه‌ریزی پست‌ها.", status: "در انتظار تأیید", meta: "در صف بررسی کیفیت و امنیت", icon: CalendarCheck, tone: "violet", action: "مشاهده وضعیت", updatedAt: 2, requests: 4, priority: 4 },
  ];

  const productTasks = [
    { title: "روش خرید ناقص است", status: "مهم", tone: "orange" as Tone, icon: CreditCard, product: "پکیج آموزش آنلاین بیان", action: "تکمیل", meta: "قیمت و مسیر خرید" },
    { title: "۲ پیام بی‌پاسخ داری", status: "پاسخ بده", tone: "violet" as Tone, icon: MessageCircle, product: "ابزار مدیریت سفارش", action: "پاسخ", meta: "آخرین پیام: ۱ ساعت پیش" },
    { title: "تصویر دوم ضعیف است", status: "بهبود", tone: "sky" as Tone, icon: Sparkles, product: "مینی‌دوره تولید محتوا", action: "آپلود", meta: "اعتماد صفحه محصول" },
    { title: "توضیح کوتاه نامشخص است", status: "اصلاح", tone: "orange" as Tone, icon: ClipboardList, product: "قالب آماده صفحه محصول", action: "ویرایش", meta: "زیرعنوان محصول" },
    { title: "ویدئوی معرفی نداری", status: "پیشنهاد", tone: "emerald" as Tone, icon: Sparkles, product: "ربات حسابداری سبز", action: "افزودن", meta: "افزایش نرخ تبدیل" },
  ];

  const visibleProductTasks = showAllProductTasks ? productTasks : productTasks.slice(0, 3);
  const hiddenProductTasksCount = Math.max(0, productTasks.length - 3);

  const sortOptions: Array<{ value: ProductSortMode; label: string; hint: string }> = [
    { value: "needsAction", label: "نیازمند اقدام", hint: "اول نقص‌ها" },
    { value: "latest", label: "جدیدترین", hint: "آخرین تغییر" },
    { value: "requests", label: "درخواست بیشتر", hint: "براساس پیام‌ها" },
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

  if (selectedProduct) {
    return <EntityDetailPanel item={selectedProduct} kind="product" onBack={() => setSelectedProduct(null)} />;
  }

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="مدیریت محصولات"
        title="محصولات من"
        subtitle="همه محصول‌هایی که ثبت کرده‌ای، وضعیت بررسی، بازدید، واکنش‌ها و کارهای لازم برای انتشار اینجا مدیریت می‌شوند."
        icon={Box}
        primaryAction="ثبت محصول جدید"
      />

      <DashboardMetricCards
        items={[
          { label: "کل محصولات", value: String(products.length), detail: "محصول ثبت‌شده", icon: Box, tone: "violet" },
          { label: "منتشر شده", value: String(products.filter((item) => item.status === "منتشر شده").length), detail: "قابل مشاهده برای کاربران", icon: CheckCircle2, tone: "emerald" },
          { label: "نیازمند اصلاح", value: String(products.filter((item) => item.status === "نیازمند اصلاح").length), detail: "برای انتشار کاملش کن", icon: ClipboardList, tone: "orange" },
          { label: "درخواست خرید/اطلاعات", value: String(products.reduce((sum, item) => sum + item.requests, 0)), detail: "از کاربران دریافت شده", icon: Inbox, tone: "sky" },
        ]}
      />

      <section className="dashboard-card p-3 sm:p-4">
        <div className="mb-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3 text-right">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-orange-50 text-orange-700">
              <Target className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-black text-slate-950">اقدام‌های فوری محصولات</h2>
              <p className="mt-1 text-xs font-bold text-slate-500">
                فقط ۳ مورد اول نمایش داده می‌شود تا سریع بفهمی هر محصول چه چیزی کم دارد.
              </p>
            </div>
          </div>

          {hiddenProductTasksCount > 0 ? (
            <button
              type="button"
              onClick={() => setShowAllProductTasks((current) => !current)}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-50 px-4 py-2 text-xs font-black text-violet-700 transition hover:bg-violet-100"
            >
              {showAllProductTasks ? "نمایش کمتر" : `مشاهده ${hiddenProductTasksCount} مورد دیگر`}
              <ArrowLeft className={cn("h-4 w-4 transition", showAllProductTasks ? "rotate-90" : "")} />
            </button>
          ) : null}
        </div>

        <div className="grid gap-2 xl:grid-cols-3">
          {visibleProductTasks.map((task) => {
            const Icon = task.icon;
            const tone = toneClasses[task.tone];

            return (
              <article
                key={`${task.product}-${task.title}`}
                className="group grid min-h-[104px] gap-3 rounded-[1.25rem] border border-violet-100 bg-white p-3 text-right transition hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50/25 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center xl:grid-cols-[auto_minmax(0,1fr)_auto]"
              >
                <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl", tone.soft, tone.text)}>
                  <Icon className="h-5 w-5" />
                </span>

                <div className="min-w-0">
                  <div className="mb-1 flex flex-wrap items-center gap-2">
                    <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-black", tone.soft, tone.text)}>
                      {task.status}
                    </span>
                    <p className="truncate text-[11px] font-black text-slate-400">{task.product}</p>
                  </div>
                  <h3 className="text-sm font-black leading-6 text-slate-950">{task.title}</h3>
                  <p className="mt-0.5 truncate text-[11px] font-bold text-slate-500">{task.meta}</p>
                </div>

                <button className="inline-flex cursor-pointer items-center justify-center rounded-2xl bg-white px-3 py-2 text-[11px] font-black text-violet-700 ring-1 ring-violet-100 transition hover:bg-violet-50 sm:self-center lg:col-span-2 xl:col-span-1">
                  {task.action}
                </button>
              </article>
            );
          })}
        </div>
      </section>

      <SectionShell title="لیست محصولات" subtitle="مرتب‌سازی و صفحه‌بندی واقعی روی همین لیست اعمال می‌شود." icon={LayoutGrid}>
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

        <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {pagedProducts.map((item) => (
            <WorkItemCard key={item.title} item={item} onOpen={() => setSelectedProduct(item)} />
          ))}
        </div>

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
      </SectionShell>
    </div>
  );
}


function NeedsDashboardPanel() {
  const [selectedNeed, setSelectedNeed] = useState<WorkItem | null>(null);

  const needs: WorkItem[] = [
    { title: "نیاز به داشبورد فروش ساده", subtitle: "برای فروشگاه‌های کوچک که اکسل و پیام‌ها را جدا مدیریت می‌کنند.", status: "داغ شده", meta: "۵۶ حمایت · ۱۴ نفر حاضر به تست", icon: Target, tone: "orange", action: "مشاهده نیاز" },
    { title: "ابزار ثبت سفارش واتساپ", subtitle: "نیاز ثبت‌شده برای مدیریت سفارش‌های دستی.", status: "در حال گفت‌وگو", meta: "۸ پاسخ جدید", icon: ClipboardList, tone: "sky", action: "بررسی پاسخ‌ها" },
    { title: "سیستم رزرو ساده برای مربی‌ها", subtitle: "نیاز تازه با چند راه‌حل پیشنهادی.", status: "منتشر شده", meta: "۳ سازنده علاقه‌مند", icon: CalendarCheck, tone: "emerald", action: "پیگیری" },
  ];

  const needActions: CompactActionItem[] = [
    { title: "نیاز واتساپ را شفاف‌تر کن", context: "ابزار ثبت سفارش واتساپ", meta: "برای اتصال بهتر به سازنده‌ها", status: "اقدام", tone: "orange", icon: ClipboardList, action: "ویرایش" },
    { title: "۸ پاسخ جدید را بررسی کن", context: "داشبورد فروش ساده", meta: "گفت‌وگوها روی تصمیم سازنده اثر دارند", status: "پاسخ‌ها", tone: "violet", icon: MessageCircle, action: "بررسی" },
    { title: "یک سازنده اعلام علاقه کرده", context: "داشبورد فروش ساده", meta: "می‌تواند نمونه اولیه طراحی کند", status: "جدید", tone: "emerald", icon: User, action: "اتصال" },
    { title: "محصول مرتبط پیدا شد", context: "ابزار مدیریت سفارش", meta: "ممکن است نیاز تو را سریع‌تر پوشش دهد", status: "مرتبط", tone: "sky", icon: Box, action: "مشاهده" },
  ];

  if (selectedNeed) {
    return <EntityDetailPanel item={selectedNeed} kind="need" onBack={() => setSelectedNeed(null)} />;
  }

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="بانک نیازهای من"
        title="نیازهای من"
        subtitle="نیازهایی که ثبت کرده‌ای یا دنبال می‌کنی، میزان حمایت، گفت‌وگوها و اتصال به سازنده‌ها در این بخش دیده می‌شود."
        icon={ClipboardList}
        primaryAction="ثبت نیاز جدید"
      />
      <DashboardMetricCards
        items={[
          { label: "نیازهای ثبت‌شده", value: "۳", detail: "۲ نیاز فعال", icon: ClipboardList, tone: "sky" },
          { label: "حمایت کاربران", value: "۷۲", detail: "روی نیازهای تو", icon: Heart, tone: "rose" },
          { label: "حاضر به تست", value: "۲۱", detail: "کاربر علاقه‌مند", icon: CheckCircle2, tone: "emerald" },
          { label: "پاسخ جدید", value: "۸", detail: "نیازمند بررسی", icon: MessageCircle, tone: "violet" },
        ]}
      />

      <CompactActionStrip
        title="اقدام‌های سریع نیازها"
        subtitle="فقط ۳ مورد اول نمایش داده می‌شود تا سریع بفهمی کدام نیاز چه پیگیری‌ای می‌خواهد."
        icon={Target}
        items={needActions}
      />

      <SectionShell title="نیازهای فعال" subtitle="برای هر نیاز باید حمایت، آمادگی تست، گفت‌وگو و وضعیت ساخت دیده شود." icon={Target}>
        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {needs.map((item) => <WorkItemCard key={item.title} item={item} onOpen={() => setSelectedNeed(item)} />)}
        </div>
      </SectionShell>
    </div>
  );
}


function CampaignsDashboardPanel() {
  const [selectedCampaign, setSelectedCampaign] = useState<WorkItem | null>(null);

  const campaigns: WorkItem[] = [
    { title: "کمپین ابزار مدیریت سفارش", subtitle: "هدف مالی ۱,۲۰۰,۰۰۰ تومان، ۷۴٪ تکمیل شده.", status: "در حال جذب", meta: "۳۵۲ همراه · ۱۲ روز مانده", icon: Heart, tone: "violet", action: "مدیریت کمپین" },
    { title: "ایده ربات حسابداری سبز", subtitle: "در مرحله پروتوتایپ و دریافت بازخورد کاربران.", status: "اعتبارسنجی", meta: "۴۸ علاقه‌مند · ۹ تستر", icon: Lightbulb, tone: "emerald", action: "مشاهده بازخورد" },
    { title: "پیش‌نمایش پلتفرم آموزش بیان", subtitle: "ایده آموزشی با ویدیو و مسیر ساخت اولیه.", status: "پیش‌نویس", meta: "نیاز به تکمیل پاداش‌ها", icon: Sparkles, tone: "orange", action: "تکمیل" },
  ];

  const campaignActions: CompactActionItem[] = [
    { title: "آپدیت جدید منتشر کن", context: "کمپین ابزار مدیریت سفارش", meta: "۳ روز از آخرین گزارش گذشته است", status: "فوری", tone: "orange", icon: Bell, action: "انتشار" },
    { title: "پاداش نقره‌ای را واضح‌تر کن", context: "پیش‌نمایش پلتفرم آموزش بیان", meta: "زمان فعال شدن دسترسی مشخص نیست", status: "مهم", tone: "violet", icon: Gift, action: "ویرایش" },
    { title: "ریسک‌های ساخت را کامل کن", context: "کمپین ابزار مدیریت سفارش", meta: "برای تأیید ادمین لازم است", status: "بررسی", tone: "sky", icon: ShieldCheck, action: "تکمیل" },
    { title: "بازخورد تسترها را جواب بده", context: "ایده ربات حسابداری سبز", meta: "۹ تستر منتظر پاسخ‌اند", status: "پاسخ", tone: "emerald", icon: MessageCircle, action: "پاسخ" },
  ];

  if (selectedCampaign) {
    return <EntityDetailPanel item={selectedCampaign} kind="idea" onBack={() => setSelectedCampaign(null)} />;
  }

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="ایده‌ها و همراهی‌ها"
        title="ایده‌ها و همراهی‌های من"
        subtitle="اینجا ایده‌ها، پروتوتایپ‌ها و کمپین‌های همراهی تو مدیریت می‌شوند؛ از اعتبارسنجی تا جذب حمایت و انتشار آپدیت."
        icon={Lightbulb}
        primaryAction="ثبت ایده یا همراهی"
      />
      <DashboardMetricCards
        items={[
          { label: "ایده‌ها", value: "۲", detail: "۱ مورد آماده کمپین", icon: Lightbulb, tone: "orange" },
          { label: "کمپین فعال", value: "۱", detail: "در حال جذب حمایت", icon: Heart, tone: "violet" },
          { label: "مبلغ جمع‌آوری‌شده", value: "۸۹۲,۰۰۰", detail: "تومان تا امروز", icon: WalletCards, tone: "emerald" },
          { label: "آپدیت لازم", value: "۱", detail: "کمپین نیاز به گزارش دارد", icon: Bell, tone: "sky" },
        ]}
      />

      <CompactActionStrip
        title="اقدام‌های فوری ایده و همراهی"
        subtitle="کارهایی که روی اعتماد همراهان و تأیید کمپین اثر مستقیم دارند."
        icon={Target}
        items={campaignActions}
      />

      <SectionShell title="ایده‌ها و کمپین‌ها" subtitle="وضعیت ساخت، هدف مالی، مسیر ساخت، پاداش‌ها و گفت‌وگوها را پیگیری کن." icon={LayoutGrid}>
        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {campaigns.map((item) => <WorkItemCard key={item.title} item={item} onOpen={() => setSelectedCampaign(item)} />)}
        </div>
      </SectionShell>
    </div>
  );
}


function SupportsDashboardPanel() {
  const supports: WorkItem[] = [
    { title: "ابزار مدیریت سفارش اینستاگرام", subtitle: "پاداش: ۳ ماه استفاده رایگان بعد از انتشار.", status: "در حال ساخت", meta: "پرداخت: ۵۰۰,۰۰۰ تومان", icon: ShieldCheck, tone: "violet", action: "مشاهده جزئیات" },
    { title: "اپلیکیشن فروشگاهی", subtitle: "پاداش: کد تخفیف ۳۰٪ برای خرید اولیه.", status: "پاداش آماده", meta: "پرداخت: ۳۰۰,۰۰۰ تومان", icon: Gift, tone: "emerald", action: "دریافت پاداش" },
    { title: "کلاس آنلاین بیان", subtitle: "پاداش: دسترسی زودهنگام به نسخه آزمایشی.", status: "موفق شده", meta: "پرداخت: ۲۰۰,۰۰۰ تومان", icon: CheckCircle2, tone: "sky", action: "مشاهده رسید" },
  ];

  const supportActions: CompactActionItem[] = [
    { title: "پاداش آماده دریافت است", context: "اپلیکیشن فروشگاهی", meta: "کد تخفیف ۳۰٪ را بردار", status: "آماده", tone: "emerald", icon: Gift, action: "دریافت" },
    { title: "گزارش ساخت جدید را ببین", context: "ابزار مدیریت سفارش", meta: "آخرین آپدیت مسیر ساخت منتشر شد", status: "آپدیت", tone: "violet", icon: Bell, action: "مشاهده" },
    { title: "رسید حمایت را ذخیره کن", context: "کلاس آنلاین بیان", meta: "رسید پرداخت آماده دانلود است", status: "رسید", tone: "sky", icon: CreditCard, action: "دانلود" },
  ];

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="پیگیری حمایت‌ها"
        title="حمایت‌های من"
        subtitle="همه کمپین‌هایی که حمایت کرده‌ای، وضعیت ساخت، پاداش‌ها، رسیدها و درخواست‌های بازگشت وجه در این بخش هستند."
        icon={Heart}
      />
      <DashboardMetricCards
        items={[
          { label: "حمایت‌ها", value: "۴", detail: "۳ کمپین فعال یا موفق", icon: Heart, tone: "rose" },
          { label: "پاداش آماده", value: "۱", detail: "قابل استفاده همین حالا", icon: Gift, tone: "emerald" },
          { label: "مبلغ پرداختی", value: "۱,۲۰۰,۰۰۰", detail: "تومان در مجموع", icon: WalletCards, tone: "violet" },
          { label: "رسیدها", value: "۴", detail: "قابل مشاهده و پیگیری", icon: CreditCard, tone: "sky" },
        ]}
      />

      <CompactActionStrip
        title="پیگیری‌های سریع حمایت‌ها"
        subtitle="مواردی که بهتر است قبل از مرور کل حمایت‌ها ببینی."
        icon={Bell}
        items={supportActions}
      />

      <SectionShell title="کمپین‌های حمایت‌شده" subtitle="وضعیت هر حمایت، پاداش و رسید پرداخت را از همین‌جا پیگیری کن." action="مشاهده قوانین بازگشت وجه" icon={ShieldCheck}>
        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {supports.map((item) => <WorkItemCard key={item.title} item={item} />)}
        </div>
      </SectionShell>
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
  { q: "چطور محصولم سریع‌تر بررسی می‌شود؟", a: "اطلاعات محصول، تصاویر، روش خرید و توضیح ارزش محصول را کامل کن تا نیاز به رفت‌وبرگشت کمتری باشد." },
  { q: "پاداش همراهی چه زمانی فعال می‌شود؟", a: "بعد از رسیدن کمپین به وضعیت موفق یا طبق زمان‌بندی سازنده، پاداش در بخش پاداش‌ها فعال می‌شود." },
  { q: "برای مشکل پرداخت باید چه اطلاعاتی بدهم؟", a: "شماره پیگیری، مبلغ، تاریخ پرداخت و نام کمپین یا محصول مرتبط را در تیکت ثبت کن." },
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

function SupportDashboardPanel() {
  const [supportMode, setSupportMode] = useState<"overview" | "create" | "detail">("overview");
  const [selectedTicketId, setSelectedTicketId] = useState(supportTickets[0]?.id ?? 1);
  const [query, setQuery] = useState("");
  const [ticketCategory, setTicketCategory] = useState("products");
  const [ticketPriority, setTicketPriority] = useState("normal");

  const selectedTicket = supportTickets.find((ticket) => ticket.id === selectedTicketId) ?? supportTickets[0];
  const filteredFaq = supportFaqItems.filter((item) => `${item.q} ${item.a}`.includes(query.trim()));

  function openTicket(ticketId: number) {
    setSelectedTicketId(ticketId);
    setSupportMode("detail");
  }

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
                  { label: "نیازها", value: "needs", hint: "ثبت نیاز، پاسخ‌ها و اتصال به سازنده", tone: "sky" },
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
                onClick={() => setSupportMode("overview")}
                className="group relative min-h-[50px] flex-1 overflow-hidden rounded-[20px] bg-gradient-to-l from-violet-700 to-purple-500 text-sm font-black text-white shadow-[0_18px_38px_rgba(124,58,237,0.20)] transition hover:-translate-y-0.5"
              >
                <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.24),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-130%] group-hover:opacity-100" />
                <span className="relative">ثبت تیکت</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (supportMode === "detail") {
    const tone = toneClasses[selectedTicket.tone];

    return (
      <div className="dashboard-panel-enter space-y-5">
        <section className="dashboard-card p-4 sm:p-5 lg:p-6">
          <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
            <div className="flex items-start gap-3 text-right">
              <span className={cn("grid h-14 w-14 shrink-0 place-items-center rounded-[22px]", tone.soft, tone.text)}>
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
                <h1 className="text-2xl font-black leading-tight text-slate-950 sm:text-3xl">{selectedTicket.title}</h1>
                <p className="mt-2 text-sm font-bold leading-7 text-slate-500">
                  دسته‌بندی: {selectedTicket.category} · آخرین تغییر: {selectedTicket.time}
                </p>
              </div>
            </div>

            <span className={cn("w-fit rounded-[20px] border px-4 py-2 text-sm font-black", tone.soft, tone.text, tone.border)}>
              {selectedTicket.status}
            </span>
          </div>
        </section>

        <section className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="dashboard-card p-4 sm:p-5 lg:p-6">
            <div className="mb-5 flex items-center gap-3 text-right">
              <span className="grid h-12 w-12 place-items-center rounded-[20px] bg-violet-50 text-violet-700">
                <MessageCircle className="h-6 w-6" />
              </span>
              <div>
                <h2 className="text-xl font-black text-slate-950">گفت‌وگوی تیکت</h2>
                <p className="mt-1 text-xs font-bold text-slate-500">پاسخ‌ها و پیام‌های مرتبط با همین تیکت.</p>
              </div>
            </div>

            <div className="space-y-3">
              {selectedTicket.messages.map((message, index) => (
                <div
                  key={`${message.time}-${index}`}
                  className={cn(
                    "max-w-[86%] rounded-3xl p-4 text-right",
                    message.from === "user" ? "bg-violet-50" : "mr-auto bg-white shadow-sm ring-1 ring-violet-100",
                  )}
                >
                  <p className="text-xs font-black text-violet-700">{message.from === "user" ? "شما" : "پشتیبانی رواج"}</p>
                  <p className="mt-2 text-sm font-bold leading-7 text-slate-600">{message.text}</p>
                  <p className="mt-2 text-[11px] font-bold text-slate-400">{message.time}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-3xl border border-violet-100 bg-white p-3">
              <textarea className="min-h-24 w-full resize-none bg-transparent text-sm font-bold leading-7 outline-none placeholder:text-slate-400" placeholder="پاسخ خودت را بنویس..." />
              <div className="mt-3 flex justify-end">
                <button className="rounded-2xl bg-violet-700 px-4 py-2 text-xs font-black text-white">ارسال پاسخ</button>
              </div>
            </div>
          </div>

          <aside className="space-y-5">
            <div className="dashboard-card p-4">
              <h3 className="text-base font-black text-slate-950">خلاصه تیکت</h3>
              <div className="mt-4 space-y-3">
                {[
                  ["شماره تیکت", `#RVJ-${1000 + selectedTicket.id}`],
                  ["بخش مرتبط", selectedTicket.category],
                  ["وضعیت", selectedTicket.status],
                  ["آخرین پیام", selectedTicket.time],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-2xl border border-violet-100 bg-white px-3 py-3">
                    <p className="text-[11px] font-bold text-slate-400">{label}</p>
                    <p className="mt-1 text-xs font-black text-slate-700">{value}</p>
                  </div>
                ))}
              </div>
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
              <p className="text-base font-black text-slate-950">۳</p>
              <p className="text-[10px] font-bold text-slate-500">تیکت</p>
            </div>
            <div className="rounded-[18px] bg-white px-3 py-2.5">
              <p className="text-base font-black text-emerald-600">۱</p>
              <p className="text-[10px] font-bold text-slate-500">پاسخ</p>
            </div>
            <div className="rounded-[18px] bg-white px-3 py-2.5">
              <p className="text-base font-black text-amber-600">۲h</p>
              <p className="text-[10px] font-bold text-slate-500">میانگین</p>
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

      <section className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="dashboard-card p-4 sm:p-5 lg:p-6">
          <div className="mb-5 flex items-center gap-3 text-right">
            <span className="grid h-14 w-14 place-items-center rounded-[22px] bg-slate-50 text-slate-700">
              <Search className="h-7 w-7" />
            </span>
            <div>
              <h2 className="text-2xl font-black text-slate-950">راهنمای سریع</h2>
              <p className="mt-1 text-sm font-bold text-slate-500">جواب سوال‌های پرتکرار و مسیرهای سریع حل مشکل.</p>
            </div>
          </div>

          <div className="relative mb-5 flex h-[58px] items-center gap-3 rounded-[22px] border border-violet-100 bg-white px-4 shadow-[0_10px_30px_rgba(76,29,149,0.04)]">
            <Search className="h-5 w-5 shrink-0 text-violet-600" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-full min-w-0 flex-1 bg-transparent text-sm font-bold text-slate-700 outline-none placeholder:text-slate-300"
              placeholder="جستجو در سوالات پشتیبانی..."
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {(query.trim() ? filteredFaq : supportFaqItems).map((item) => (
              <div key={item.q} className="rounded-[24px] border border-violet-100 bg-white p-4 text-right transition hover:bg-violet-50/35">
                <h3 className="text-sm font-black text-slate-950">{item.q}</h3>
                <p className="mt-2 text-xs font-bold leading-6 text-slate-500">{item.a}</p>
              </div>
            ))}
          </div>
        </div>

        <aside className="dashboard-card p-4 sm:p-5">
          <div className="mb-4 flex flex-col gap-3">
            <div className="flex items-center gap-3 text-right">
              <span className="grid h-12 w-12 place-items-center rounded-[20px] bg-violet-50 text-violet-700">
                <Ticket className="h-6 w-6" />
              </span>
              <div>
                <h2 className="text-xl font-black text-slate-950">تیکت‌های اخیر</h2>
                <p className="mt-1 text-xs font-bold text-slate-500">هر تیکت در صفحه جدا باز می‌شود.</p>
              </div>
            </div>

            <span className="inline-flex w-fit items-center justify-center rounded-[18px] border border-violet-100 bg-violet-50 px-4 py-2 text-xs font-black text-violet-700">
              ۳ تیکت فعال
            </span>
          </div>

          <div className="space-y-2.5">
            {supportTickets.map((ticket) => {
              const tone = toneClasses[ticket.tone];

              return (
                <button
                  key={ticket.id}
                  type="button"
                  onClick={() => openTicket(ticket.id)}
                  className="group flex w-full items-center justify-between gap-3 rounded-[22px] border border-violet-100 bg-slate-50/45 p-3 text-right transition hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_12px_28px_rgba(76,29,149,0.06)]"
                >
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-black text-slate-950">{ticket.title}</h3>
                    <p className="mt-1 text-[11px] font-black text-slate-400">آخرین پیام: {ticket.time}</p>
                    <span className={cn("mt-2 inline-flex rounded-full px-2.5 py-1 text-[10px] font-black", tone.soft, tone.text)}>
                      {ticket.status}
                    </span>
                  </div>

                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-violet-700 shadow-[0_8px_18px_rgba(15,23,42,0.08)] ring-1 ring-violet-100 transition group-hover:-translate-x-0.5">
                    <ArrowLeft className="h-4 w-4" />
                  </span>
                </button>
              );
            })}
          </div>
        </aside>
      </section>
    </div>
  );
}


function MessagesDashboardPanel() {
  const messageActions: CompactActionItem[] = [
    { title: "پیام ارسال شهرستان", context: "سارا محمدی · محصول", meta: "سؤال خرید محصول", status: "پاسخ بده", tone: "violet", icon: MessageCircle, action: "پاسخ" },
    { title: "درخواست نسخه موبایل", context: "مهدی کاظمی · نیاز", meta: "نیازمند توضیح فنی", status: "در انتظار", tone: "emerald", icon: User, action: "بررسی" },
    { title: "تیکت پاداش باز است", context: "پشتیبانی رواج", meta: "درخواست بررسی پاداش", status: "تیکت", tone: "orange", icon: HelpCircle, action: "پیگیری" },
    { title: "آپدیت کمپین منتشر شد", context: "تیم اپلیکیشن فروشگاهی", meta: "برای حمایت فعال", status: "مشاهده", tone: "rose", icon: Bell, action: "مشاهده" },
  ];

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="مرکز گفت‌وگو"
        title="گفت‌وگوهای من"
        subtitle="پیام‌های محصول، نیاز، کمپین و پشتیبانی در یک inbox واحد قرار می‌گیرند تا کاربر بین نقش‌ها گم نشود."
        icon={MessageCircle}
      />

      <CompactActionStrip
        title="پیام‌های نیازمند توجه"
        subtitle="پیام‌های مهم بالای صفحه می‌آیند تا بین گفت‌وگوها گم نشوند."
        icon={Inbox}
        items={messageActions}
      />

      <section className="grid gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
        <SectionShell title="لیست گفت‌وگوها" subtitle="فیلتر بر اساس محصول، نیاز، کمپین و پشتیبانی." icon={Inbox}>
          <StatusList
            items={[
              { title: "سارا محمدی", description: "آیا این محصول ارسال به شهرستان دارد؟", status: "پاسخ بده", tone: "violet", icon: User },
              { title: "مهدی کاظمی", description: "امکان نسخه موبایل برای ابزار سفارش وجود دارد؟", status: "در انتظار پاسخ", tone: "emerald", icon: MessageCircle },
              { title: "تیم اپلیکیشن فروشگاهی", description: "آپدیت جدید کمپین منتشر شد.", status: "مشاهده", tone: "rose", icon: Bell },
              { title: "پشتیبانی رواج", description: "درخواست بررسی پاداش ثبت شد.", status: "تیکت باز", tone: "orange", icon: HelpCircle },
            ]}
          />
        </SectionShell>
        <SectionShell title="جزئیات گفت‌وگو" subtitle="نمونه نمای گفت‌وگو داخل همین صفحه." action="باز کردن صفحه مرتبط" icon={MessageCircle}>
          <div className="space-y-3">
            <div className="max-w-[80%] rounded-3xl bg-violet-50 p-4 text-right">
              <p className="text-xs font-black text-violet-700">سارا محمدی</p>
              <p className="mt-2 text-sm leading-7 text-slate-600">سلام، این محصول ارسال به شهرستان هم دارد؟</p>
            </div>
            <div className="mr-auto max-w-[80%] rounded-3xl bg-white p-4 text-right shadow-sm">
              <p className="text-xs font-black text-slate-500">پاسخ شما</p>
              <p className="mt-2 text-sm leading-7 text-slate-600">بله، ارسال از طریق پست انجام می‌شود و زمان آماده‌سازی حدود ۲ روز است.</p>
            </div>
            <div className="rounded-3xl border border-violet-100 bg-white p-3">
              <textarea className="min-h-24 w-full resize-none bg-transparent text-sm font-bold leading-7 outline-none placeholder:text-slate-400" placeholder="پاسخ خودت را بنویس..." />
              <div className="mt-3 flex justify-end">
                <button className="rounded-2xl bg-violet-700 px-4 py-2 text-xs font-black text-white">ارسال پاسخ</button>
              </div>
            </div>
          </div>
        </SectionShell>
      </section>
    </div>
  );
}


function SavedDashboardPanel() {
  const savedActions: CompactActionItem[] = [
    { title: "۲ آپدیت جدید برای محصول‌ها", context: "ذخیره‌شده‌ها", meta: "محصول‌هایی که دنبال می‌کنی تغییر کرده‌اند", status: "آپدیت", tone: "violet", icon: Bell, action: "مشاهده" },
    { title: "یک نیاز داغ شده", context: "نیاز دنبال‌شده", meta: "حمایت کاربران بالا رفته است", status: "داغ", tone: "orange", icon: Target, action: "بررسی" },
    { title: "پاداش جدید اضافه شد", context: "همراهی ذخیره‌شده", meta: "سطح پاداش کمپین تغییر کرده", status: "پاداش", tone: "emerald", icon: Gift, action: "مشاهده" },
  ];

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="آیتم‌های ذخیره‌شده"
        title="ذخیره‌شده‌ها و دنبال‌شده‌ها"
        subtitle="محصولات، نیازها، ایده‌ها و همراهی‌هایی که ذخیره یا دنبال کرده‌ای، همراه با آخرین آپدیتشان اینجا نمایش داده می‌شوند."
        icon={Bookmark}
      />
      <DashboardMetricCards
        items={[
          { label: "محصول ذخیره‌شده", value: "۶", detail: "۲ آپدیت جدید", icon: Box, tone: "violet" },
          { label: "نیاز دنبال‌شده", value: "۴", detail: "۱ نیاز داغ شده", icon: ClipboardList, tone: "emerald" },
          { label: "ایده دنبال‌شده", value: "۳", detail: "۲ تستر جدید", icon: Lightbulb, tone: "orange" },
          { label: "همراهی ذخیره‌شده", value: "۲", detail: "۱ پاداش جدید", icon: Heart, tone: "rose" },
        ]}
      />

      <CompactActionStrip
        title="آپدیت‌های مهم ذخیره‌شده‌ها"
        subtitle="فقط تغییراتی که ممکن است نیاز به تصمیم داشته باشند بالا می‌آیند."
        icon={Bell}
        items={savedActions}
      />

      <SectionShell title="آخرین ذخیره‌شده‌ها" subtitle="فیلتر نوع، تاریخ ذخیره و آخرین آپدیت باید در نسخه نهایی دیده شود." action="مدیریت همه" icon={Bookmark}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[...followedCards, ...suggestedCards.slice(0, 1)].map((item) => (
            <SmallTrackingCard key={item.title} item={item} button="مشاهده" />
          ))}
        </div>
      </SectionShell>
    </div>
  );
}


function InviteFriendsDashboardPanel() {
  const [copied, setCopied] = useState(false);
  const referralLink = "ravaj.app/join?ref=MOHAMMAD";
  const referralCode = "MOHAMMAD";

  const copyReferral = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(referralLink).catch(() => undefined);
    }

    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const invitedFriends = [
    { name: "سارا محمدی", time: "امروز", status: "ثبت‌نام کرد", tone: "emerald" as Tone },
    { name: "مهدی کاظمی", time: "دیروز", status: "در انتظار", tone: "orange" as Tone },
    { name: "نیلوفر احمدی", time: "۳ روز پیش", status: "پاداش آماده", tone: "violet" as Tone },
  ];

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
          { label: "دعوت موفق", value: "۱۲", icon: Users, tone: "violet" as Tone },
          { label: "اعتبار", value: "۲۴۰هزار", icon: WalletCards, tone: "orange" as Tone },
          { label: "در انتظار", value: "۵", icon: Send, tone: "sky" as Tone },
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
              <p className="mt-1 text-xs font-bold text-slate-500">این کارت جدا از بنر اصلی است تا صفحه خلوت‌تر بماند.</p>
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
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-[20px] bg-violet-700 px-5 text-sm font-black text-white shadow-[0_8px_18px_rgba(124,58,237,0.14)] transition hover:-translate-y-0.5 hover:bg-violet-800 lg:w-auto"
              >
                <Copy className="h-4 w-4" />
                {copied ? "لینک کپی شد" : "کپی لینک دعوت"}
              </button>
            </div>

            <div className="relative mt-4 rounded-[1.25rem] border border-violet-100 bg-white px-4 py-3">
              <p className="truncate text-left text-sm font-black text-slate-500" dir="ltr">{referralLink}</p>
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
              <p className="mt-1 text-xs font-bold text-slate-500">۳ دعوت موفق دیگر مانده.</p>
            </div>
          </div>

          <div className="rounded-[1.5rem] bg-violet-50/75 p-4 text-center">
            <p className="text-xs font-black text-slate-500">سطح فعلی</p>
            <p className="mt-1 text-2xl font-black text-violet-700">نقره‌ای</p>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white">
              <div className="h-full w-[72%] rounded-full bg-violet-700" />
            </div>
            <p className="mt-3 text-xs font-bold text-slate-500">۱۲ از ۱۵ دعوت موفق</p>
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
              <p className="mt-1 text-xs font-bold text-slate-500">فقط یک ایمیل یا شماره وارد کن.</p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_170px]">
            <input
              dir="ltr"
              placeholder="example@email.com / 0912..."
              className="h-[54px] rounded-[22px] border border-violet-100 bg-white px-4 text-left text-sm font-extrabold text-slate-700 outline-none transition placeholder:text-slate-300 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
            />
            <button className="group relative h-[54px] overflow-hidden rounded-[22px] bg-gradient-to-l from-violet-700 to-purple-500 text-sm font-black text-white shadow-[0_8px_20px_rgba(124,58,237,0.12)] transition hover:-translate-y-0.5">
              <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.24),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-130%] group-hover:opacity-100" />
              <span className="relative inline-flex items-center gap-2">
                ارسال دعوت
                <Send className="h-4 w-4" />
              </span>
            </button>
          </div>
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
            {invitedFriends.map((friend) => {
              const tone = toneClasses[friend.tone];

              return (
                <div key={friend.name} className="flex items-center justify-between gap-3 rounded-[1.15rem] border border-violet-100 bg-white p-3 text-right transition hover:bg-violet-50/25">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-black text-slate-950">{friend.name}</h3>
                    <p className="mt-1 text-[11px] font-bold text-slate-400">{friend.time}</p>
                  </div>
                  <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-[10px] font-black", tone.soft, tone.text)}>
                    {friend.status}
                  </span>
                </div>
              );
            })}
          </div>
        </aside>
      </section>
    </div>
  );
}


function RewardsDashboardPanel() {
  const rewards: WorkItem[] = [
    { title: "۳ ماه استفاده رایگان", subtitle: "برای کمپین ابزار مدیریت سفارش.", status: "آماده دریافت", meta: "اعتبار تا ۲۵ خرداد", icon: Gift, tone: "emerald", action: "دریافت" },
    { title: "کد تخفیف ۳۰٪", subtitle: "برای اپلیکیشن فروشگاهی.", status: "فعال", meta: "کد: RWJ-30-ALIX", icon: Sparkles, tone: "violet", action: "کپی کد" },
    { title: "نشان حامی اولیه", subtitle: "برای همراهی با کلاس آنلاین بیان.", status: "ثبت شده", meta: "نمایش در پروفایل", icon: Award, tone: "orange", action: "مشاهده" },
  ];

  const rewardActions: CompactActionItem[] = [
    { title: "پاداش آماده دریافت", context: "۳ ماه استفاده رایگان", meta: "اعتبار تا ۲۵ خرداد", status: "آماده", tone: "emerald", icon: Gift, action: "دریافت" },
    { title: "کد تخفیف فعال است", context: "اپلیکیشن فروشگاهی", meta: "کد را قبل از خرید کپی کن", status: "فعال", tone: "violet", icon: Sparkles, action: "کپی" },
    { title: "نشان جدید در پروفایل", context: "حامی اولیه", meta: "قابل نمایش در پروفایل عمومی", status: "جدید", tone: "orange", icon: Award, action: "نمایش" },
  ];

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="پاداش‌های من"
        title="پاداش‌ها"
        subtitle="کد تخفیف، پیش‌دسترسی، استفاده رایگان، اعتبار خرید و نشان‌های حامی اولیه باید اینجا قابل پیگیری باشند."
        icon={Gift}
      />

      <CompactActionStrip
        title="پاداش‌های قابل استفاده"
        subtitle="پاداش‌هایی که همین حالا ارزش اقدام دارند بالای صفحه نمایش داده می‌شوند."
        icon={Gift}
        items={rewardActions}
      />

      <SectionShell title="پاداش‌های فعال" subtitle="هر پاداش باید وضعیت، زمان اعتبار، روش استفاده و کمپین مرتبط داشته باشد." icon={Gift}>
        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {rewards.map((item) => <WorkItemCard key={item.title} item={item} />)}
        </div>
      </SectionShell>
    </div>
  );
}


function PaymentsDashboardPanel() {
  const paymentActions: CompactActionItem[] = [
    { title: "رسید پرداخت آماده است", context: "حمایت ابزار مدیریت سفارش", meta: "شماره RWJ-5201", status: "رسید", tone: "sky", icon: ClipboardList, action: "دانلود" },
    { title: "پاداش پرداخت فعال شده", context: "اپلیکیشن فروشگاهی", meta: "پرداخت ۳۰۰,۰۰۰ تومان", status: "پاداش", tone: "violet", icon: Gift, action: "دریافت" },
    { title: "همه پرداخت‌ها موفق‌اند", context: "تراکنش‌ها", meta: "درخواست بازگشت وجه فعال نیست", status: "موفق", tone: "emerald", icon: CheckCircle2, action: "جزئیات" },
  ];

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="مالی و رسیدها"
        title="پرداخت‌ها"
        subtitle="همه تراکنش‌ها، رسیدها، وضعیت بازگشت وجه و پرداخت‌های مرتبط با حمایت‌ها یا خریدهای محدود اینجا دیده می‌شوند."
        icon={CreditCard}
      />
      <DashboardMetricCards
        items={[
          { label: "کل پرداخت‌ها", value: "۴", detail: "همه موفق", icon: CreditCard, tone: "violet" },
          { label: "مبلغ پرداختی", value: "۱,۲۰۰,۰۰۰", detail: "تومان", icon: WalletCards, tone: "emerald" },
          { label: "بازگشت وجه", value: "۰", detail: "درخواست فعال ندارد", icon: ShieldCheck, tone: "sky" },
          { label: "رسید آماده", value: "۴", detail: "قابل مشاهده", icon: ClipboardList, tone: "orange" },
        ]}
      />

      <CompactActionStrip
        title="اقدام‌های سریع مالی"
        subtitle="رسیدها، پاداش‌های مالی و موارد قابل پیگیری سریع اینجا می‌آیند."
        icon={CircleDollarSign}
        items={paymentActions}
      />

      <SectionShell title="تراکنش‌های اخیر" subtitle="هر تراکنش باید شماره پیگیری، وضعیت، کمپین/محصول مرتبط و رسید داشته باشد." action="دانلود گزارش" icon={CircleDollarSign}>
        <StatusList
          items={[
            { title: "حمایت از ابزار مدیریت سفارش", description: "۵۰۰,۰۰۰ تومان · شماره پیگیری RWJ-5201", status: "پرداخت موفق", tone: "emerald", icon: Coins },
            { title: "حمایت از اپلیکیشن فروشگاهی", description: "۳۰۰,۰۰۰ تومان · شماره پیگیری RWJ-4188", status: "پاداش آماده", tone: "violet", icon: Gift },
            { title: "حمایت از کلاس آنلاین بیان", description: "۲۰۰,۰۰۰ تومان · شماره پیگیری RWJ-3920", status: "موفق", tone: "sky", icon: CheckCircle2 },
          ]}
        />
      </SectionShell>
    </div>
  );
}


function BadgesDashboardPanel() {
  const badgeActions: CompactActionItem[] = [
    { title: "۲ مأموریت امروز باقی مانده", context: "زنجیره ۱۵ روزه", meta: "برای حفظ زنجیره فعالیت", status: "امروز", tone: "sky", icon: CalendarCheck, action: "انجام" },
    { title: "بازخورد طلایی نزدیک است", context: "۸۰٪ تکمیل شده", meta: "یک بازخورد مفید دیگر ثبت کن", status: "۸۰٪", tone: "orange", icon: Star, action: "ثبت" },
    { title: "نشان کاشف نیاز آماده است", context: "نیاز داغ ثبت شده", meta: "در پروفایل قابل نمایش می‌شود", status: "جدید", tone: "emerald", icon: Target, action: "مشاهده" },
  ];

  const badgeCards = [
    { title: "حامی فعال", description: "حمایت از ۳ کمپین", status: "گرفته شد", tone: "violet" as Tone, icon: Award },
    { title: "بازخورد طلایی", description: "ثبت ۵ بازخورد مفید", status: "۸۰٪", tone: "orange" as Tone, icon: Star },
    { title: "کاشف نیاز", description: "ثبت یک نیاز داغ", status: "جدید", tone: "emerald" as Tone, icon: Target },
    { title: "زنجیره ۱۵ روزه", description: "۲ مأموریت امروز باقی مانده", status: "ادامه بده", tone: "sky" as Tone, icon: CalendarCheck },
  ];

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="رشد و مشارکت"
        title="امتیازها و نشان‌ها"
        subtitle="امتیاز کل، مأموریت‌ها، نشان‌ها و زنجیره فعالیت کاربر برای افزایش مشارکت در رواج نمایش داده می‌شوند."
        icon={Award}
      />

      <CompactActionStrip
        title="مأموریت‌های سریع رشد"
        subtitle="کارهای کوتاهی که روی امتیاز و نشان‌ها اثر مستقیم دارند."
        icon={Star}
        items={badgeActions}
      />

      <section className="grid items-start gap-5 xl:grid-cols-[320px_minmax(0,1fr)]">
        <SectionShell title="امتیاز من" subtitle="خلاصه کوتاه وضعیت مشارکت." icon={Star}>
          <div className="rounded-[1.6rem] border border-violet-100 bg-violet-50/65 p-4 text-right">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-black text-slate-500">امتیاز کل</p>
                <p className="mt-1 text-4xl font-black leading-none text-violet-700">۲,۴۸۰</p>
              </div>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-violet-700 shadow-sm">
                <Star className="h-6 w-6" />
              </span>
            </div>

            <div className="mb-3 flex items-center justify-between text-xs font-black text-slate-500">
              <span>رتبه هفته: ۱۲</span>
              <span>۶۸٪ تا سطح بعدی</span>
            </div>

            <div className="h-2.5 overflow-hidden rounded-full bg-white">
              <div className="h-full w-[68%] rounded-full bg-violet-700" />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-white p-3">
                <p className="text-[11px] font-bold text-slate-400">این هفته</p>
                <p className="mt-1 text-sm font-black text-emerald-700">+۳۲۰</p>
              </div>
              <div className="rounded-2xl bg-white p-3">
                <p className="text-[11px] font-bold text-slate-400">سطح فعلی</p>
                <p className="mt-1 text-sm font-black text-violet-700">فعال</p>
              </div>
            </div>
          </div>
        </SectionShell>

        <SectionShell title="نشان‌های اخیر" subtitle="نشان‌هایی که گرفته‌ای یا نزدیک به دریافتشان هستی." icon={Award}>
          <div className="grid gap-3 sm:grid-cols-2">
            {badgeCards.map((item) => (
              <WorkItemCard key={item.title} item={{ ...item, meta: item.description, action: "مشاهده", subtitle: item.description }} />
            ))}
          </div>
        </SectionShell>
      </section>
    </div>
  );
}



type ReadyAvatar = {
  id: string;
  label: string;
  initials: string;
  background: string;
  decoration: string;
};

const readyAvatars: ReadyAvatar[] = [
  { id: "violet", label: "بنفش رواج", initials: "MP", background: "linear-gradient(135deg, #6D28D9 0%, #8B5CF6 52%, #C084FC 100%)", decoration: "bg-violet-100 text-violet-700" },
  { id: "emerald", label: "سبز رشد", initials: "ر", background: "linear-gradient(135deg, #059669 0%, #34D399 55%, #A7F3D0 100%)", decoration: "bg-emerald-100 text-emerald-700" },
  { id: "amber", label: "طلایی لانچ", initials: "ل", background: "linear-gradient(135deg, #D97706 0%, #F59E0B 55%, #FDE68A 100%)", decoration: "bg-amber-100 text-amber-700" },
  { id: "rose", label: "صورتی محصول", initials: "پ", background: "linear-gradient(135deg, #E11D48 0%, #FB7185 55%, #FDA4AF 100%)", decoration: "bg-rose-100 text-rose-700" },
  { id: "slate", label: "مینیمال تیره", initials: "S", background: "linear-gradient(135deg, #0F172A 0%, #334155 55%, #94A3B8 100%)", decoration: "bg-slate-100 text-slate-700" },
  { id: "sky", label: "آبی سازنده", initials: "A", background: "linear-gradient(135deg, #2563EB 0%, #38BDF8 55%, #BAE6FD 100%)", decoration: "bg-sky-100 text-sky-700" },
];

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

function AccountAvatarModal({
  selectedAvatar,
  selectedAvatarId,
  uploadedAvatar,
  onSelectAvatar,
  onUploadAvatar,
  onClose,
}: {
  selectedAvatar: ReadyAvatar;
  selectedAvatarId: string;
  uploadedAvatar: string | null;
  onSelectAvatar: (id: string) => void;
  onUploadAvatar: (event: ChangeEvent<HTMLInputElement>) => void;
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState<"ready" | "upload">("ready");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return null;
  }

  return createPortal(
    <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/35 px-3 py-4 backdrop-blur-sm" dir="rtl" role="dialog" aria-modal="true">
      <button type="button" className="absolute inset-0 cursor-default" onClick={onClose} aria-label="بستن انتخاب تصویر پروفایل" />

      <div className="dashboard-panel-enter relative max-h-[calc(100dvh-28px)] w-full max-w-[720px] overflow-hidden rounded-[32px] border border-violet-100 bg-white text-right shadow-[0_34px_110px_rgba(15,23,42,0.22)]">
        <div className="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-violet-100/90 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-8 h-52 w-52 rounded-full bg-amber-100/70 blur-3xl" />

        <div className="relative grid md:grid-cols-[220px_1fr]">
          <div className="hidden border-l border-violet-100/80 bg-gradient-to-b from-violet-50/95 to-white p-5 md:block">
            <div className="flex h-full min-h-[330px] flex-col justify-between rounded-[26px] border border-white/80 bg-white/70 p-4">
              <div>
                <span className="inline-flex rounded-full bg-white px-3 py-2 text-xs font-black text-violet-700 shadow-sm">پیش‌نمایش پروفایل</span>
                <div className="mx-auto mt-7 grid h-28 w-28 place-items-center overflow-hidden rounded-[34px] text-3xl font-black text-white shadow-[0_24px_52px_rgba(124,58,237,0.25)]" style={{ background: selectedAvatar.background }}>
                  {uploadedAvatar ? <img src={uploadedAvatar} alt="پروفایل انتخاب‌شده" className="h-full w-full object-cover" /> : selectedAvatar.initials}
                </div>
                <p className="mt-5 text-center text-sm font-black text-slate-800">محمد پارسا</p>
                <p className="mt-1 text-center text-xs font-bold text-slate-500">سازنده فعال رواج</p>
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
              <button type="button" onClick={onClose} className="grid h-10 w-10 place-items-center rounded-2xl bg-slate-50 text-slate-500 transition hover:bg-violet-50 hover:text-violet-700">
                <X className="h-5 w-5" />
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
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {readyAvatars.map((avatar) => {
                  const isSelected = !uploadedAvatar && selectedAvatarId === avatar.id;
                  return (
                    <button
                      key={avatar.id}
                      type="button"
                      onClick={() => onSelectAvatar(avatar.id)}
                      className={cn(
                        "group relative flex min-h-[92px] flex-col items-center justify-center gap-2 rounded-[24px] border p-2 text-center transition-all duration-300 hover:-translate-y-0.5",
                        isSelected ? "border-violet-300 bg-violet-50 shadow-[0_16px_34px_rgba(124,58,237,0.10)]" : "border-violet-100 bg-white hover:border-violet-200",
                      )}
                    >
                      <span className="grid h-11 w-11 place-items-center rounded-2xl text-sm font-black text-white shadow-sm" style={{ background: avatar.background }}>
                        {avatar.initials}
                      </span>
                      <span className="text-[11px] font-black text-slate-600">{avatar.label}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <label className="flex min-h-[220px] cursor-pointer flex-col items-center justify-center rounded-[26px] border border-dashed border-violet-200 bg-violet-50/50 p-5 text-center transition hover:bg-violet-50">
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onUploadAvatar} className="hidden" />
                <span className="grid h-16 w-16 place-items-center overflow-hidden rounded-[24px] bg-white text-violet-700 shadow-[0_18px_38px_rgba(124,58,237,0.10)]">
                  {uploadedAvatar ? <img src={uploadedAvatar} alt="پیش‌نمایش عکس پروفایل" className="h-full w-full object-cover" /> : <UploadCloud className="h-8 w-8" />}
                </span>
                <span className="mt-4 block text-sm font-black text-slate-800">برای انتخاب عکس کلیک کن</span>
                <span className="mt-1 block text-xs font-bold leading-6 text-slate-500">PNG، JPG یا WEBP مناسب است.</span>
              </label>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={onClose} className="rounded-2xl border border-violet-100 bg-white px-4 py-2.5 text-xs font-black text-slate-600 transition hover:bg-violet-50 hover:text-violet-700">
                انصراف
              </button>
              <button type="button" onClick={onClose} className="rounded-2xl bg-violet-700 px-5 py-2.5 text-xs font-black text-white transition hover:bg-violet-800">
                ثبت تصویر
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  , document.body);
}


function AccountDashboardPanel() {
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

  const selectedAvatar = readyAvatars.find((avatar) => avatar.id === selectedAvatarId) ?? readyAvatars[0];
  const toggle = (key: keyof typeof settings) => setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  const handleSelectAvatar = (id: string) => {
    setSelectedAvatarId(id);
    setUploadedAvatar(null);
  };
  const handleUploadAvatar = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setUploadedAvatar(URL.createObjectURL(file));
  };

  const trustItems = [
    { title: "تکمیل پروفایل", description: "نام، موبایل، شهر و تصویر حساب ثبت شده‌اند.", status: "۷۵٪", tone: "violet" as Tone, icon: User },
    { title: "موبایل", description: "شماره موبایل برای ورود و اعلان‌های مهم تأیید شده است.", status: "تأیید شده", tone: "emerald" as Tone, icon: CheckCircle2 },
    { title: "ایمیل", description: "برای رسیدها، بازیابی حساب و گزارش‌های مالی تأییدش کن.", status: "اقدام لازم", tone: "orange" as Tone, icon: Inbox },
    { title: "احراز سازنده", description: "برای ساخت کمپین پولی و دریافت حمایت مالی لازم می‌شود.", status: "شروع نشده", tone: "violet" as Tone, icon: ShieldCheck },
  ];

  const accountStats = [
    { label: "شناسه حساب", value: "RVJ-10482" },
    { label: "عضویت", value: "از فروردین ۱۴۰۳" },
    { label: "آخرین ورود", value: "امروز، ۱۰:۴۲" },
    { label: "دستگاه فعال", value: "Chrome روی Windows" },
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
                    className="group relative grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-[28px] text-lg font-black text-white shadow-[0_18px_38px_rgba(124,58,237,0.22)] transition hover:-translate-y-1"
                    style={{ background: selectedAvatar.background }}
                    aria-label="انتخاب تصویر پروفایل"
                  >
                    {uploadedAvatar ? <img src={uploadedAvatar} alt="تصویر پروفایل" className="h-full w-full object-cover" /> : selectedAvatar.initials}
                    <span className="absolute bottom-1.5 left-1.5 grid h-7 w-7 place-items-center rounded-full bg-white/95 text-violet-700 shadow-lg transition group-hover:scale-110">
                      <Pencil className="h-3.5 w-3.5" />
                    </span>
                  </button>

                  <div>
                    <h3 className="text-lg font-black text-slate-950">محمد پارسا</h3>
                    <p className="mt-1 text-xs font-bold text-slate-500">سازنده فعال رواج · کاربر چندنقشی</p>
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
                <AccountSettingsField label="نام نمایشی" value="محمد پارسا" icon={User} />
                <AccountSettingsField label="ایمیل حساب" value="mohammad@ravaj.app" icon={Mail} dir="ltr" />
                <AccountSettingsField label="شماره تماس" value="09123456789" icon={Phone} dir="ltr" />
                <AccountSettingsField label="آدرس صفحه سازنده" value="ravaj.app/@mohammad" icon={Globe2} dir="ltr" />
              </div>

              <label className="block text-right">
                <span className="mb-2 block text-sm font-black text-slate-700">معرفی کوتاه</span>
                <textarea
                  dir="rtl"
                  defaultValue="سازنده محصولات دیجیتال و علاقه‌مند به رشد محصول‌های تازه در رواج."
                  className="min-h-[126px] w-full resize-none rounded-[24px] border border-violet-100 bg-white p-4 text-sm font-semibold leading-8 text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
                />
              </label>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button className="group relative min-h-[52px] flex-1 overflow-hidden rounded-[20px] bg-gradient-to-l from-violet-700 to-purple-500 text-sm font-black text-white shadow-[0_18px_38px_rgba(124,58,237,0.22)] transition hover:-translate-y-0.5">
                  <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.24),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-130%] group-hover:opacity-100" />
                  <span className="relative">ذخیره تغییرات</span>
                </button>
                <button className="min-h-[52px] flex-1 rounded-[20px] border border-violet-100 bg-white text-sm font-black text-slate-600 transition hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-700">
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
              <SettingsToggleRow title="خلاصه هفتگی" desc="گزارش کوتاه از بازدید، رأی و گفت‌وگوها." checked={settings.weeklyDigest} onChange={() => toggle("weeklyDigest")} icon={Sparkles} />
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
          selectedAvatar={selectedAvatar}
          selectedAvatarId={selectedAvatarId}
          uploadedAvatar={uploadedAvatar}
          onSelectAvatar={handleSelectAvatar}
          onUploadAvatar={handleUploadAvatar}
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
  const [openPanel, setOpenPanel] = useState<"create" | "wallet" | "messages" | "notifications" | "profile" | null>(null);

  const closePanel = () => setOpenPanel(null);

  const openDepositFlow = () => {
    onViewChange("ravaj-credit-deposit");
    closePanel();
  };

  const navigateTo = (view: DashboardView) => {
    onViewChange(view);
    closePanel();
  };

  const dropdownBase =
    "ravaj-animate-dropdown-in fixed inset-x-3 top-[82px] z-40 max-h-[calc(100dvh-104px)] overflow-auto rounded-[24px] border border-violet-100 bg-white p-2 text-right shadow-[0_24px_70px_rgba(76,29,149,0.18)] sm:inset-x-auto sm:left-0 sm:top-[calc(100%+10px)]";

  return (
    <header className="sticky top-2 z-40 mx-auto w-full max-w-[1560px] px-2 sm:top-4 sm:px-5 md:px-6 xl:px-8">
      {openPanel ? (
        <button
          type="button"
          aria-label="بستن منو"
          onClick={closePanel}
          className="fixed inset-0 z-30 cursor-default bg-transparent"
          tabIndex={-1}
        />
      ) : null}

      <div className="rounded-[24px] border border-violet-100/80 bg-white/92 p-2 shadow-[0_14px_46px_rgba(76,29,149,0.07)] backdrop-blur-xl sm:rounded-[30px] sm:p-3 sm:shadow-[0_18px_70px_rgba(76,29,149,0.08)]">
        <div className="flex items-center justify-between gap-2 sm:gap-3" dir="rtl">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <div className="relative hidden lg:block">
              <div
                className={cn(
                  "group relative flex h-[60px] min-w-[378px] items-center gap-3 overflow-hidden rounded-[24px] bg-gradient-to-l from-[#5B21B6] via-[#7C3AED] to-[#A855F7] px-3 text-right text-white shadow-[0_18px_44px_rgba(124,58,237,0.28)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_26px_56px_rgba(124,58,237,0.36)]",
                  ((activeView === "ravaj-credit" || activeView === "ravaj-credit-deposit") || openPanel === "wallet") && "ring-4 ring-violet-100",
                )}
              >
                <span className="absolute inset-0 bg-[radial-gradient(circle_at_25%_25%,rgba(255,255,255,0.24),transparent_34%),linear-gradient(110deg,transparent,rgba(255,255,255,0.22),transparent)] opacity-80 transition duration-700 group-hover:translate-x-[-120%]" />
                <button
                  type="button"
                  onClick={() => navigateTo("ravaj-credit")}
                  className="relative z-10 flex min-w-0 flex-1 items-center gap-3 text-right"
                  aria-label="مشاهده کیف پول و موجودی اعتبار رواج"
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[18px] bg-white/18 backdrop-blur-sm transition-transform duration-300 group-hover:scale-105 group-hover:bg-white/24">
                    <WalletCards className="h-6 w-6" strokeWidth={2.45} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-black text-white/78">کیف پول / اعتبار رواج</span>
                    <span className="mt-1 block truncate text-[18px] font-black tracking-tight text-white">{headerWalletSummary.balance}</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={openDepositFlow}
                  className="relative z-10 inline-flex h-11 shrink-0 items-center gap-2 rounded-[18px] bg-white px-4 text-xs font-black text-violet-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-violet-50"
                  aria-label="واریز اعتبار رواج"
                >
                  <Plus className="h-4 w-4" />
                  واریز اعتبار
                </button>
              </div>

              {openPanel === "wallet" ? (
                <div className={cn(dropdownBase, "sm:w-[360px]")}> 
                  <div className="mb-2 rounded-[22px] bg-gradient-to-l from-violet-700 to-purple-500 p-4 text-white">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-black text-white/70">موجودی قابل استفاده</span>
                      <span className="rounded-full bg-white/14 px-3 py-1 text-[11px] font-black">کیف پول</span>
                    </div>
                    <p className="mt-3 text-2xl font-black">{headerWalletSummary.balance}</p>
                    <p className="mt-1 text-xs font-bold leading-6 text-white/70">واریز فقط به اعتبار داخلی رواج اضافه می‌شود.</p>
                  </div>

                  {[
                    { title: "واریز سریع", desc: "صفحه واریز داخل خرید و مالی", icon: Plus, view: "ravaj-credit-deposit" as DashboardView, tone: "violet" as Tone },
                    { title: "تراکنش‌ها و رسیدها", desc: "پیگیری واریزها و پرداخت‌ها", icon: ClipboardList, view: "payments" as DashboardView, tone: "emerald" as Tone },
                    { title: "قوانین اعتبار", desc: "غیرقابل برداشت برای کاربر عادی", icon: ShieldCheck, view: "payment-rules" as DashboardView, tone: "orange" as Tone },
                  ].map((item) => (
                    <HeaderMenuRow key={item.title} item={item} onClick={() => navigateTo(item.view)} />
                  ))}
                </div>
              ) : null}
            </div>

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
                onClick={() => setOpenPanel(openPanel === "messages" ? null : "messages")}
                className={cn(
                  "group relative grid h-11 w-11 shrink-0 place-items-center rounded-2xl border shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_14px_30px_rgba(124,58,237,0.12)] sm:h-12 sm:w-12",
                  openPanel === "messages" || activeView === "messages" ? "border-violet-200 bg-violet-50 text-violet-700 ring-4 ring-violet-100" : "border-slate-100 bg-slate-50 text-slate-700",
                )}
                aria-label="مشاهده پیام‌ها"
                aria-expanded={openPanel === "messages"}
              >
                <Inbox className="h-5 w-5" />
                <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-violet-700 px-1 text-[10px] font-black text-white ring-2 ring-white">۲</span>
                <span className="pointer-events-none absolute -bottom-9 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-xl bg-slate-950 px-3 py-1.5 text-[11px] font-extrabold text-white opacity-0 shadow-lg transition group-hover:opacity-100 md:block">
                  پیام‌ها
                </span>
              </button>

              {openPanel === "messages" ? (
                <div className={cn(dropdownBase, "sm:w-[310px]")}>
                  <div className="mb-2 rounded-[20px] bg-violet-50 p-3">
                    <p className="text-sm font-black text-slate-800">پیام‌های جدید</p>
                    <p className="mt-1 text-xs font-bold text-slate-500">۲ پیام نیازمند بررسی داری</p>
                  </div>

                  {[
                    { title: "سؤال درباره ارسال محصول", desc: "۱ ساعت پیش", icon: MessageCircle, view: "messages" as DashboardView, tone: "violet" as Tone },
                    { title: "پاسخ تازه به نیازت", desc: "داشبورد فروش ساده", icon: ClipboardList, view: "needs" as DashboardView, tone: "sky" as Tone },
                  ].map((item) => (
                    <HeaderMenuRow key={item.title} item={item} onClick={() => navigateTo(item.view)} />
                  ))}

                  <button
                    type="button"
                    onClick={() => navigateTo("messages")}
                    className="mt-2 h-11 w-full rounded-[18px] bg-violet-50 text-xs font-black text-violet-700 transition hover:bg-violet-100"
                  >
                    مشاهده همه پیام‌ها
                  </button>
                </div>
              ) : null}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPanel(openPanel === "notifications" ? null : "notifications")}
                className={cn(
                  "group relative grid h-11 w-11 shrink-0 place-items-center rounded-2xl border shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_14px_30px_rgba(124,58,237,0.12)] sm:h-12 sm:w-12",
                  openPanel === "notifications" ? "border-violet-200 bg-violet-50 text-violet-700 ring-4 ring-violet-100" : "border-slate-100 bg-slate-50 text-slate-700",
                )}
                aria-label="مشاهده اعلان‌ها"
                aria-expanded={openPanel === "notifications"}
              >
                <Bell className="h-5 w-5" />
                <span className="absolute right-3 top-3 h-2.5 w-2.5 rounded-full bg-violet-600 ring-2 ring-white" />
                <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-violet-700 px-1 text-[10px] font-black text-white ring-2 ring-white">۴</span>
                <span className="pointer-events-none absolute -bottom-9 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-xl bg-slate-950 px-3 py-1.5 text-[11px] font-extrabold text-white opacity-0 shadow-lg transition group-hover:opacity-100 md:block">
                  اعلان‌ها
                </span>
              </button>

              {openPanel === "notifications" ? (
                <div className={cn(dropdownBase, "sm:w-[330px]")}>
                  <div className="mb-2 rounded-[20px] bg-violet-50 p-3">
                    <p className="text-sm font-black text-slate-800">اعلان‌های امروز</p>
                    <p className="mt-1 text-xs font-bold text-slate-500">کارهای مهم داشبوردت را سریع پیگیری کن</p>
                  </div>

                  {[
                    { title: "پاداش آماده دریافت است", desc: "۳ ماه استفاده رایگان", icon: Gift, view: "rewards" as DashboardView, tone: "emerald" as Tone },
                    { title: "آپدیت کمپین منتشر کن", desc: "۳ روز از آخرین گزارش گذشته", icon: TrendingUp, view: "campaigns" as DashboardView, tone: "orange" as Tone },
                    { title: "تیکت پشتیبانی پاسخ دارد", desc: "مشکل آپلود تصویر محصول", icon: LifeBuoy, view: "support" as DashboardView, tone: "violet" as Tone },
                  ].map((item) => (
                    <HeaderMenuRow key={item.title} item={item} onClick={() => navigateTo(item.view)} />
                  ))}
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
                  <p className="max-w-[128px] truncate text-sm font-extrabold text-slate-800 lg:max-w-none">سلام، علی احمدی</p>
                  <p className="text-xs font-medium text-slate-500">کاربر فعال</p>
                </div>
                <div className="grid h-9 w-9 place-items-center rounded-2xl bg-gradient-to-br from-violet-700 to-purple-400 text-xs font-black text-white shadow-[0_10px_25px_rgba(124,58,237,0.18)] sm:h-10 sm:w-10 sm:text-sm">
                  ع
                </div>
              </button>

              {openPanel === "profile" ? (
                <div className={cn(dropdownBase, "sm:w-[280px]")}>
                  <div className="mb-2 rounded-[20px] bg-violet-50 p-3">
                    <p className="text-sm font-black text-slate-800">علی احمدی</p>
                    <p className="mt-1 text-xs font-bold text-slate-500">داشبورد رواج</p>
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
          <div
            className={cn(
              "group relative flex min-h-[62px] w-full items-center justify-between gap-3 overflow-hidden rounded-[22px] bg-gradient-to-l from-[#5B21B6] via-[#7C3AED] to-[#A855F7] px-3 text-right text-white shadow-[0_14px_34px_rgba(124,58,237,0.24)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_22px_46px_rgba(124,58,237,0.32)]",
              (activeView === "ravaj-credit" || activeView === "ravaj-credit-deposit") && "ring-4 ring-violet-100",
            )}
          >
            <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.24),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-130%] group-hover:opacity-100" />
            <button type="button" onClick={() => navigateTo("ravaj-credit")} className="relative z-10 flex min-w-0 flex-1 items-center gap-3 text-right" aria-label="مشاهده کیف پول و موجودی اعتبار رواج">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[16px] bg-white/18 backdrop-blur-sm transition-transform duration-300 group-hover:scale-105 group-hover:bg-white/24">
                <WalletCards className="h-5 w-5" strokeWidth={2.6} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-black text-white/78">کیف پول / اعتبار رواج</span>
                <span className="mt-1 block truncate text-base font-black text-white sm:text-lg">{headerWalletSummary.balance}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={openDepositFlow}
              className="relative z-10 inline-flex h-10 shrink-0 items-center gap-1.5 rounded-[16px] bg-white px-3 text-xs font-black text-violet-700 shadow-sm transition hover:bg-violet-50"
              aria-label="واریز اعتبار رواج"
            >
              <Plus className="h-4 w-4" />
              واریز اعتبار
            </button>
          </div>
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
  onViewChange,
  onLogoutClick,
}: {
  activeView: DashboardView;
  onViewChange: (view: DashboardView) => void;
  onLogoutClick: () => void;
}) {
  return (
    <aside className="fixed bottom-0 right-0 top-0 z-50 hidden w-[304px] p-3 lg:block xl:w-[320px]">
      <div className="h-[100dvh] min-h-0 max-h-full">
        <SidebarContent activeView={activeView} onViewChange={onViewChange} onLogoutClick={onLogoutClick} />
      </div>
    </aside>
  );
}

function MobileDrawer({
  open,
  activeView,
  onViewChange,
  onClose,
  onLogoutClick,
}: {
  open: boolean;
  activeView: DashboardView;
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
        <SidebarContent compact activeView={activeView} onViewChange={onViewChange} onClose={onClose} onLogoutClick={onLogoutClick} />
      </aside>
    </>
  );
}

function SidebarContent({
  compact = false,
  activeView,
  onViewChange,
  onClose,
  onLogoutClick,
}: {
  compact?: boolean;
  activeView: DashboardView;
  onViewChange: (view: DashboardView) => void;
  onClose?: () => void;
  onLogoutClick: () => void;
}) {
  const activeGroupId = getSidebarGroupId(activeView);
  const [openGroupId, setOpenGroupId] = useState<SidebarGroupId | null>(activeGroupId ?? "overview");

  useEffect(() => {
    if (activeGroupId) {
      setOpenGroupId(activeGroupId);
    }
  }, [activeGroupId]);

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
              className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-slate-50 text-slate-600 transition hover:bg-rose-50 hover:text-rose-500 lg:hidden"
              aria-label="بستن منو"
            >
              <X className="h-5 w-5" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="ravaj-sidebar-scroll flex min-h-0 flex-1 flex-col overflow-y-auto px-3.5 pb-4">
        <nav className="space-y-2 pt-1">
          {sidebarGroups.map((group) => (
            <SidebarSubmenuGroup
              key={group.id}
              group={group}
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
        <Sparkles className="h-6 w-6" strokeWidth={2.55} />
      </div>

      <div className="min-w-0 text-right">
        <h2 className="text-[28px] font-black leading-none tracking-tight text-slate-950">رواج</h2>
        <p className="mt-2 whitespace-nowrap text-[12px] font-extrabold text-slate-500">برای من · حساب واحد</p>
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
  open,
  activeView,
  onSelectGroup,
  onToggleGroup,
  onSelectChild,
}: {
  group: SidebarNavGroup;
  open: boolean;
  activeView: DashboardView;
  onSelectGroup: () => void;
  onToggleGroup: () => void;
  onSelectChild: (item: NavItem) => void;
}) {
  const Icon = group.icon;
  const hasActiveChild = group.items.some((item) => item.id === activeView);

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
          {group.badge ? <RippleBadge value={group.badge} active={hasActiveChild} /> : null}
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
              const active = activeView === child.id;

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

                  {child.badge ? (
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
  onSelectInvite,
  onLogoutClick,
}: {
  activeView: DashboardView;
  onSelectInvite: () => void;
  onLogoutClick: () => void;
}) {
  return (
    <div className="mt-auto shrink-0 pt-1">
      <div className="mb-3 rounded-[22px] border border-violet-100 bg-violet-50/60 p-3 text-right">
        <p className="text-[12px] font-black text-violet-700">سایدبار مطابق حساب واحد</p>
        <p className="mt-1 text-[11px] font-bold leading-5 text-slate-500">نمای کلی، فعالیت‌ها، خرید و مالی، مرکز سازنده، پشتیبانی و حساب در همین مسیر یکپارچه شده‌اند.</p>
      </div>
      <div className="grid w-full grid-cols-2 gap-3">
        <SidebarActionTile
          icon={Share2}
          title="دعوت دوستان"
          active={activeView === "invite"}
          onClick={onSelectInvite}
          tone="orchid"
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
}: {
  icon: LucideIcon;
  title: string;
  active?: boolean;
  onClick?: () => void;
  danger?: boolean;
  tone?: SidebarActionTone;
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


function WelcomeHero({ stats }: { stats: Array<{ label: string; value: string; icon: LucideIcon; tone: Tone }> }) {
  return (
    <section className="dashboard-card overflow-hidden p-4 sm:p-6 xl:p-8">
      <div className="grid items-center gap-6 xl:grid-cols-[340px_minmax(0,1fr)] xl:[direction:ltr] 2xl:grid-cols-[380px_minmax(0,1fr)]">
        <div className="relative mx-auto h-[210px] w-full max-w-[min(280px,calc(100vw-24px))] sm:h-[250px] sm:max-w-[320px] xl:mx-0 xl:h-[300px] xl:max-w-none 2xl:h-[330px]">
          <MascotImage />
        </div>

        <div dir="rtl" className="min-w-0 text-center xl:text-right">
          <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700">
            <Sparkles className="h-4 w-4" />
            رواج، مخصوص تو
          </span>
          <h1 className="text-3xl font-black tracking-tight text-slate-950 sm:text-4xl xl:text-5xl">
            سلام علی 👋
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm font-bold leading-7 text-slate-500 xl:mx-0">
            امروز ۴ اتفاق مهم در رواج داری. اینجا همه چیزهای مهم برای تو جمع شده‌اند.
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
                        <p className="mt-1 truncate text-[11px] font-bold text-slate-400">وضعیت امروز</p>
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
          <Link key={item.title} href={item.href} className="group relative overflow-hidden rounded-3xl border border-violet-100 bg-white p-4 text-right shadow-[0_14px_34px_rgba(76,29,149,0.045)] transition hover:-translate-y-1 hover:border-violet-200">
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
            <Link key={item.title} href={item.href} className="group rounded-3xl border border-violet-100 bg-white p-4 text-right transition hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_16px_34px_rgba(76,29,149,0.06)]">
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
  const profileProgress = 65;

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

      <button className={cn("mt-6 w-full rounded-2xl bg-violet-50 px-4 font-black text-violet-700 transition hover:bg-violet-100", large ? "py-3 text-sm" : "py-2 text-xs")}>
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
            <Link key={item.title} href={item.href} className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white px-3 py-2.5 text-xs font-black text-slate-600 transition hover:bg-violet-50 hover:text-violet-700">
              <span>{item.title}</span>
              <Icon className="h-4 w-4" />
            </Link>
          );
        })}
      </div>
      <Link href="/me/actions" className="mt-3 inline-flex text-xs font-black text-violet-700">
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
    <SectionShell title="پیشنهاد شده برای تو" subtitle="براساس علاقه‌مندی‌ها و فعالیت‌های اخیرت." action="مشاهده بیشتر" icon={Sparkles}>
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
            <p className="mt-1 text-xs leading-6 text-slate-600">توضیح قیمت و روش خرید را کامل‌تر کن.</p>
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
