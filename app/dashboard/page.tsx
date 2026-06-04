"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
 Bell,
 Bookmark,
 Box,
 Check,
 ChevronDown,
 ChevronLeft,
 Clock3,
 Eye,
 Heart,
 HelpCircle,
 Home,
 Globe2,
 LifeBuoy,
 Lock,
 Mail,
 Phone,
 Search,
 UploadCloud,
 User,
 WalletCards,
 BookOpen,
 CheckCircle2,
 FileQuestion,
 LineChart,
 LogOut,
 Menu,
 MessageCircle,
 PackagePlus,
 Pencil,
 Plus,
 Rocket,
 Send,
 Settings,
 ShieldCheck,
 Sparkles,
 Trophy,
 X,
} from "lucide-react";

type ProductStatus = "published" | "review" | "draft" | "trending" | "rejected";

type Product = {
 id: number;
 name: string;
 tagline: string;
 type: string;
 status: ProductStatus;
 views: string;
 votes: number;
 comments: number;
 growth: string;
 icon: React.ElementType;
 accent: string;
};

type PageKey =
 | "dashboard"
 | "products"
 | "launches"
 | "analytics"
 | "feedback"
 | "notifications"
 | "settings"
 | "support"
 | "create-product";

type MenuItem = {
 id: PageKey;
 label: string;
 icon: React.ElementType;
 badge?: string;
};

const sidebarItems: MenuItem[] = [
 { id: "dashboard", label: "داشبورد", icon: Home },
 { id: "products", label: "محصولات من", icon: Box },
 { id: "launches", label: "لانچ‌های من", icon: Rocket },
 { id: "analytics", label: "تحلیل عملکرد", icon: LineChart },
 { id: "feedback", label: "بازخوردها و کامنت‌ها", icon: MessageCircle, badge: "۱۲" },
 { id: "notifications", label: "اعلان‌ها", icon: Bell, badge: "۵" },
];

const secondaryItems: MenuItem[] = [
 { id: "settings", label: "تنظیمات", icon: Settings },
 { id: "support", label: "پشتیبانی", icon: HelpCircle },
];

const stats = [
 {
  label: "محصولات من",
  value: "۴",
  helper: "محصولاتی که تا امروز در رواج ثبت کرده‌ای",
  trend: "+۱ از ۳۰ روز قبل",
  icon: Box,
  tone: "bg-violet-50 text-violet-600",
 },
 {
  label: "منتشرشده",
  value: "۲",
  helper: "محصول‌هایی که اکنون برای کاربران قابل مشاهده‌اند",
  trend: "+۱ از ۳۰ روز قبل",
  icon: Send,
  tone: "bg-indigo-50 text-indigo-600",
 },
 {
  label: "در انتظار بررسی",
  value: "۱",
  helper: "محصول در صف بررسی و تأیید تیم رواج قرار دارد",
  trend: "بدون تغییر",
  icon: Clock3,
  tone: "bg-amber-50 text-amber-500",
 },
 {
  label: "بازدید این ماه",
  value: "۱۲,۴۵۰",
  helper: "مجموع بازدیدی که این ماه از محصولاتت ثبت شده",
  trend: "+۱۸٪ نسبت به ماه قبل",
  icon: Eye,
  tone: "bg-emerald-50 text-emerald-600",
 },
 {
  label: "رأی‌ها",
  value: "۸۹۲",
  helper: "رأی‌هایی که کاربران برای محصولاتت ثبت کرده‌اند",
  trend: "+۲۴٪ نسبت به ماه قبل",
  icon: Heart,
  tone: "bg-rose-50 text-rose-500",
 },
];

const products: Product[] = [
 {
  id: 1,
  name: "تسکینو",
  tagline: "مدیریت هوشمند کارها و پروژه‌ها",
  type: "اپلیکیشن",
  status: "trending",
  views: "۲,۴۵۰",
  votes: 124,
  comments: 68,
  growth: "+۱۸٪",
  icon: ShieldCheck,
  accent: "from-violet-600 to-purple-500",
 },
 {
  id: 2,
  name: "فیت‌چوب",
  tagline: "مربی هوشمند تغذیه و تمرین",
  type: "وب‌سایت",
  status: "published",
  views: "۱,۹۸۰",
  votes: 112,
  comments: 38,
  growth: "+۲۴٪",
  icon: Heart,
  accent: "from-emerald-500 to-teal-400",
 },
 {
  id: 3,
  name: "دیروبار",
  tagline: "فروشگاه آنلاین مواد غذایی سالم",
  type: "SaaS",
  status: "review",
  views: "۱,۶۲۰",
  votes: 96,
  comments: 42,
  growth: "+۱۵٪",
  icon: Box,
  accent: "from-purple-600 to-indigo-500",
 },
 {
  id: 4,
  name: "اسمارت‌باکس",
  tagline: "جعبه هوشمند دریافت و مدیریت بسته‌ها",
  type: "محصول فیزیکی",
  status: "draft",
  views: "۱,۱۲۰",
  votes: 53,
  comments: 21,
  growth: "—",
  icon: PackagePlus,
  accent: "from-orange-500 to-amber-400",
 },
];

const checklist = [
 { title: "عنوان محصول کامل شد", done: true },
 { title: "شعار کوتاه نوشته شد", done: true },
 { title: "تصویر کاور اضافه شد", done: true },
 { title: "گالری تصاویر تکمیل شد", done: true },
 { title: "لینک محصول وارد شد", done: true },
 { title: "دسته‌بندی انتخاب شد", done: true },
 { title: "تگ‌ها اضافه شد", done: true },
 { title: "توضیح کامل نوشته شد", done: true },
 { title: "زمان لانچ انتخاب شود", done: false },
 { title: "ارسال برای بررسی", done: false },
];

const comments = [
 {
  user: "سارا محمدی",
  product: "تسکینو",
  text: "خیلی به دردم خورد. کاش نمودارهای بیشتری هم اضافه بشه.",
  status: "پاسخ داده نشده",
  important: true,
 },
 {
  user: "علی رضایی",
  product: "فیت‌چوب",
  text: "رابط کاربری ساده و جذابی داره، فقط زمان بارگذاری کمی طولانیه.",
  status: "پاسخ داده شد",
  important: false,
 },
 {
  user: "نرگس شریفی",
  product: "دیروبار",
  text: "امکان تنظیم اهداف روزانه عالیه، لطفاً نسخه موبایل هم ارائه بدید.",
  status: "پاسخ داده نشده",
  important: false,
 },
];

const activities = [
 { title: "محصول شما منتشر شد", desc: "تسکینو با موفقیت منتشر و قابل مشاهده شد.", icon: Send, time: "۱۰ دقیقه پیش" },
 { title: "رأی جدید برای تسکینو", desc: "کاربری به محصول شما رأی مثبت داد.", icon: Heart, time: "۲ ساعت پیش" },
 { title: "کامنت جدید دریافت شد", desc: "علی محمدی روی محصول شما نظر ثبت کرد.", icon: MessageCircle, time: "۲ ساعت پیش" },
 { title: "محصول شما به رتبه ۳ رسید", desc: "تسکینو در دسته مدیریت پروژه‌ها به رتبه ۳ رسید.", icon: Trophy, time: "دیروز" },
];

const trafficSources = [
 { label: "جستجو", value: "۴۲٪", amount: "۵,۲۲۹", color: "bg-violet-600" },
 { label: "شبکه‌های اجتماعی", value: "۲۴٪", amount: "۳,۴۸۶", color: "bg-pink-500" },
 { label: "جامعه رواج", value: "۱۸٪", amount: "۲,۲۴۸", color: "bg-blue-500" },
 { label: "مستقیم", value: "۱۲٪", amount: "۱,۴۸۷", color: "bg-amber-400" },
];

const statusStyles: Record<ProductStatus, string> = {
 published: "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100",
 review: "bg-amber-50 text-amber-600 ring-1 ring-amber-100",
 draft: "bg-blue-50 text-blue-600 ring-1 ring-blue-100",
 trending: "bg-violet-50 text-violet-600 ring-1 ring-violet-100",
 rejected: "bg-rose-50 text-rose-600 ring-1 ring-rose-100",
};

const statusLabels: Record<ProductStatus, string> = {
 published: "منتشر شده",
 review: "در انتظار بررسی",
 draft: "پیش‌نویس",
 trending: "ترند شده",
 rejected: "رد شده",
};

function cn(...classes: Array<string | false | null | undefined>) {
 return classes.filter(Boolean).join(" ");
}

function ViewportPortal({ children }: { children: React.ReactNode }) {
 const [mounted, setMounted] = useState(false);

 useEffect(() => {
  setMounted(true);
 }, []);

 if (!mounted) return null;
 return createPortal(children, document.body);
}

type SelectOption = {
 value: string;
 label: string;
 helper?: string;
 icon?: React.ElementType;
};

function SmartDropdown({
 label,
 value,
 options,
 onChange,
 align = "right",
}: {
 label: string;
 value: string;
 options: SelectOption[];
 onChange: (value: string) => void;
 align?: "right" | "left";
}) {
 const [open, setOpen] = useState(false);
 const selected = options.find((option) => option.value === value) ?? options[0];
 const SelectedIcon = selected?.icon;

 return (
  <div className="ravaj-smart-dropdown relative">
   <button
    type="button"
    onClick={() => setOpen((prev) => !prev)}
    className={cn(
     "group flex h-12 min-w-[172px] items-center justify-between gap-3 rounded-[20px] border bg-white px-4 text-right shadow-[0_10px_32px_rgba(76,29,149,0.05)] transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50/70 hover:shadow-[0_18px_44px_rgba(76,29,149,0.10)]",
     open ? "border-violet-300 ring-4 ring-violet-100" : "border-violet-100"
    )}
    aria-expanded={open}
    aria-label={label}
   >
    <span className="flex min-w-0 items-center gap-2">
     {SelectedIcon && (
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 transition group-hover:bg-white">
       <SelectedIcon size={18} />
      </span>
     )}
     <span className="min-w-0">
      <span className="block truncate text-sm font-black text-slate-700">{selected?.label}</span>
      <span className="mt-0.5 block truncate text-[10.5px] font-bold text-slate-400">{label}</span>
     </span>
    </span>
    <ChevronDown
     size={18}
     className={cn("shrink-0 text-slate-500 transition-transform duration-300", open && "rotate-180 text-violet-700")}
    />
   </button>

   {open && (
    <div
     className={cn(
      "ravaj-animate-dropdown-in absolute top-[calc(100%+10px)] z-40 w-[260px] overflow-hidden rounded-[24px] border border-violet-100 bg-white p-2 text-right shadow-[0_24px_70px_rgba(76,29,149,0.18)]",
      align === "right" ? "right-0" : "left-0"
     )}
    >
     {options.map((option) => {
      const OptionIcon = option.icon;
      const active = option.value === value;
      return (
       <button
        key={option.value}
        type="button"
        onClick={() => {
         onChange(option.value);
         setOpen(false);
        }}
        className={cn(
         "group/item flex w-full items-center justify-between gap-3 rounded-[18px] px-3 py-3 transition-all duration-300",
         active ? "bg-violet-600 text-white shadow-[0_12px_26px_rgba(124,58,237,0.22)]" : "text-slate-600 hover:bg-violet-50 hover:text-violet-700"
        )}
       >
        <span className="flex min-w-0 items-center gap-3">
         {OptionIcon && (
          <span
           className={cn(
            "grid h-9 w-9 shrink-0 place-items-center rounded-2xl transition",
            active ? "bg-white/18 text-white" : "bg-slate-50 text-violet-700 group-hover/item:bg-white"
           )}
          >
           <OptionIcon size={18} />
          </span>
         )}
         <span className="min-w-0">
          <span className="block truncate text-sm font-black">{option.label}</span>
          {option.helper && <span className={cn("mt-1 block truncate text-[11px] font-bold", active ? "text-white/75" : "text-slate-400")}>{option.helper}</span>}
         </span>
        </span>
        {active && <Check size={18} className="shrink-0" />}
       </button>
      );
     })}
    </div>
   )}
  </div>
 );
}

function Logo() {
 return (
  <div className="flex items-center gap-3 px-1">
   <div className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-[20px] bg-violet-600 text-white shadow-[0_14px_34px_rgba(124,58,237,0.22)]">
    <Sparkles size={26} strokeWidth={2.55} />
   </div>

   <div className="min-w-0 text-right">
    <h2 className="text-[28px] font-black leading-none tracking-tight text-slate-950">
     رواج
    </h2>
    <p className="mt-2 whitespace-nowrap text-[12px] font-extrabold text-slate-500">
     کشف و رشد محصولات تازه
    </p>
   </div>
  </div>
 );
}

function RippleBadge({ value, active }: { value: string; active?: boolean }) {
 return (
  <span
   className={cn(
    "relative mr-2 grid h-7 min-w-7 shrink-0 place-items-center rounded-full px-2 text-[12px] font-black transition-all duration-300 group-hover:scale-105 group-hover:shadow-[0_0_0_8px_rgba(139,92,246,0.08)]",
    active
     ? "bg-white text-violet-700"
     : "bg-violet-100/70 text-violet-600 group-hover:bg-violet-100"
   )}
  >
   <span className="pointer-events-none absolute inset-0 rounded-full border border-violet-400 opacity-0 group-hover:animate-ping group-hover:opacity-60" />
   <span className="pointer-events-none absolute inset-0 rounded-full border border-violet-300 opacity-0 [animation-delay:220ms] group-hover:animate-ping group-hover:opacity-45" />
   <span className="relative z-10">{value}</span>
  </span>
 );
}

function SidebarMainButton({
 item,
 active,
 onClick,
}: {
 item: MenuItem;
 active?: boolean;
 onClick?: () => void;
}) {
 const Icon = item.icon;

 return (
  <button
   type="button"
   onClick={onClick}
   className={cn(
    "group relative flex h-[54px] w-full items-center justify-between overflow-visible rounded-[18px] px-3.5 text-right transition-all duration-300 ease-out",
    "before:absolute before:inset-y-3 before:right-0 before:w-1 before:rounded-full before:transition-all before:duration-300",
    active
     ? "border border-violet-200 bg-violet-100 text-violet-700 shadow-[0_12px_30px_rgba(124,58,237,0.14)] before:bg-violet-600"
     : "border border-transparent text-slate-500 before:bg-transparent hover:-translate-x-1 hover:border-violet-100 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_10px_26px_rgba(124,58,237,0.08)] hover:before:bg-violet-400"
   )}
  >
   <span className="flex min-w-0 items-center gap-3">
    <span
     className={cn(
      "grid h-10 w-10 shrink-0 place-items-center rounded-[15px] transition-all duration-300 ease-out",
      active
       ? "bg-white text-violet-700 shadow-sm"
       : "bg-slate-50 text-slate-500 group-hover:scale-105 group-hover:bg-white group-hover:text-violet-700"
     )}
    >
     <Icon size={21} strokeWidth={2.35} />
    </span>

    <span className="truncate text-[15px] font-black leading-none">
     {item.label}
    </span>
   </span>

   {item.badge && <RippleBadge value={item.badge} active={active} />}
  </button>
 );
}

function SidebarFooterButton({
 item,
 active,
 onClick,
 danger,
}: {
 item: MenuItem;
 active?: boolean;
 onClick?: () => void;
 danger?: boolean;
}) {
 const Icon = item.icon;

 return (
  <button
   type="button"
   onClick={onClick}
   className={cn(
    "group relative flex h-[52px] w-full items-center gap-3 overflow-hidden rounded-[18px] border border-transparent px-3.5 text-right text-[15px] font-black transition-all duration-300 ease-out",
    "before:absolute before:inset-y-3 before:right-0 before:w-1 before:rounded-full before:bg-transparent before:transition-all before:duration-300",
    danger
     ? "text-rose-500 hover:-translate-x-1 hover:border-rose-100 hover:bg-rose-50 hover:shadow-[0_10px_26px_rgba(244,63,94,0.08)] hover:before:bg-rose-500"
     : active
      ? "border-violet-200 bg-violet-100 text-violet-700 shadow-[0_12px_30px_rgba(124,58,237,0.14)] before:bg-violet-600"
      : "text-slate-500 hover:-translate-x-1 hover:border-violet-100 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_10px_26px_rgba(124,58,237,0.08)] hover:before:bg-violet-400"
   )}
  >
   <span
    className={cn(
     "grid h-10 w-10 shrink-0 place-items-center rounded-[15px] transition-all duration-300 ease-out group-hover:scale-105",
     danger
      ? "bg-rose-50 text-rose-500 group-hover:bg-white"
      : active
       ? "bg-white text-violet-700 shadow-sm"
       : "bg-slate-50 text-slate-500 group-hover:bg-white group-hover:text-violet-700"
    )}
   >
    <Icon size={21} strokeWidth={2.35} />
   </span>

   <span className="truncate leading-none">{item.label}</span>
  </button>
 );
}

function LogoutConfirmModal({ onClose }: { onClose: () => void }) {
 return (
  <ViewportPortal>
  <div
   className="ravaj-animate-fade-in pointer-events-none fixed inset-0 z-[9999] grid place-items-center bg-transparent p-4"
   dir="rtl"
   role="dialog"
   aria-modal="true"
  >
   <button
    type="button"
    className="pointer-events-auto absolute inset-0 cursor-default bg-transparent"
    onClick={onClose}
    aria-label="بستن پنجره خروج"
   />

   <div className="ravaj-animate-modal-in pointer-events-auto relative w-full max-w-[420px] overflow-hidden rounded-[34px] border border-violet-100 bg-white p-6 text-right shadow-[0_34px_110px_rgba(15,23,42,0.22)]">
    <div className="absolute -left-12 -top-12 h-36 w-36 rounded-full bg-rose-100 blur-3xl" />
    <div className="absolute -bottom-14 right-8 h-40 w-40 rounded-full bg-violet-100 blur-3xl" />

    <div className="relative flex items-start justify-between gap-4">
     <div className="flex items-start gap-4">
      <div className="grid h-14 w-14 shrink-0 place-items-center rounded-[22px] bg-rose-50 text-rose-500 shadow-[0_14px_30px_rgba(244,63,94,0.10)]">
       <LogOut size={25} />
      </div>
      <div>
       <p className="text-2xl font-black text-slate-950">خروج از حساب</p>
       <p className="mt-2 text-sm font-bold leading-7 text-slate-500">
        مطمئنی می‌خواهی از پنل سازنده رواج خارج شوی؟
       </p>
      </div>
     </div>
     <button
      type="button"
      onClick={onClose}
      className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-slate-50 text-slate-500 transition hover:bg-violet-50 hover:text-violet-700"
      aria-label="بستن"
     >
      <X size={18} />
     </button>
    </div>

    <div className="relative mt-7 flex gap-3">
     <button
      type="button"
      onClick={onClose}
      className="h-12 flex-1 rounded-[18px] border border-violet-100 bg-white text-sm font-black text-slate-600 transition hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-700"
     >
      انصراف
     </button>
     <button
      type="button"
      onClick={onClose}
      className="h-12 flex-1 rounded-[18px] bg-rose-500 text-sm font-black text-white shadow-[0_14px_30px_rgba(244,63,94,0.22)] transition hover:-translate-y-0.5 hover:bg-rose-600 hover:shadow-[0_20px_42px_rgba(244,63,94,0.30)]"
     >
      خروج
     </button>
    </div>
   </div>
  </div>
 
  </ViewportPortal>);
}

function Sidebar({
 activePage,
 onNavigate,
 onClose,
 onLogout,
}: {
 activePage: PageKey;
 onNavigate: (page: PageKey) => void;
 onClose?: () => void;
 onLogout: () => void;
}) {
 const navigate = (page: PageKey) => {
  onNavigate(page);
  onClose?.();
 };

 return (
  <aside
   dir="rtl"
   className="flex h-full min-h-0 max-h-full w-full flex-col overflow-hidden rounded-[30px] border border-violet-100/80 bg-white/95 shadow-[0_24px_80px_rgba(76,29,149,0.10)] backdrop-blur-xl"
  >
   <div className="shrink-0 px-5 pb-4 pt-5">
    <div className="flex items-start justify-between gap-3">
     <Logo />

     {onClose && (
      <button
       type="button"
       onClick={onClose}
       className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-slate-50 text-slate-600 transition hover:bg-rose-50 hover:text-rose-500 lg:hidden"
       aria-label="بستن منو"
      >
       <X size={19} />
      </button>
     )}
    </div>
   </div>

   <div className="ravaj-sidebar-scroll flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-4">
    <nav className="space-y-2">
     {sidebarItems.map((item) => (
      <SidebarMainButton
       key={item.id}
       item={item}
       active={activePage === item.id}
       onClick={() => navigate(item.id)}
      />
     ))}
    </nav>

    <div className="my-3 h-px shrink-0 bg-violet-100/80" />

    <nav className="mt-auto space-y-2">
     {secondaryItems.map((item) => (
      <SidebarFooterButton
       key={item.id}
       item={item}
       active={activePage === item.id}
       onClick={() => navigate(item.id)}
      />
     ))}

     <SidebarFooterButton
      item={{ id: "support", label: "خروج از حساب", icon: LogOut }}
      danger
      onClick={onLogout}
     />
    </nav>
   </div>
  </aside>
 );
}

function Header({
 onOpenSidebar,
 onCreateProduct,
 onOpenNotifications,
 onOpenSettings,
 onLogout,
}: {
 onOpenSidebar: () => void;
 onCreateProduct: () => void;
 onOpenNotifications: () => void;
 onOpenSettings: () => void;
 onLogout: () => void;
}) {
 const [profileOpen, setProfileOpen] = useState(false);

 return (
  <header className="sticky top-4 z-30 rounded-[30px] border border-violet-100/80 bg-white/90 p-3 shadow-[0_18px_70px_rgba(76,29,149,0.08)] backdrop-blur-xl">
   <div className="flex items-center justify-between gap-3" dir="rtl">
    <div className="flex items-center gap-3">
     <button
      type="button"
      onClick={onCreateProduct}
      className="group relative hidden h-[56px] items-center gap-3 overflow-hidden rounded-[22px] bg-gradient-to-l from-[#6D28D9] via-[#7C3AED] to-[#A855F7] px-6 text-[15px] font-black text-white shadow-[0_18px_40px_rgba(124,58,237,0.28)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_50px_rgba(124,58,237,0.35)] lg:flex"
     >
      <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.22),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-130%] group-hover:opacity-100" />
      <span className="relative z-10">ثبت محصول جدید</span>
      <span className="relative z-10 grid h-10 w-10 place-items-center rounded-[16px] bg-white/18 backdrop-blur-sm transition-transform duration-300 group-hover:rotate-90 group-hover:bg-white/24">
       <Plus size={22} strokeWidth={2.7} />
      </span>
     </button>

     <button
      type="button"
      onClick={onOpenSidebar}
      className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-50 text-violet-700 lg:hidden"
      aria-label="باز کردن منو"
     >
      <Menu size={22} />
     </button>
    </div>

    <div className="flex items-center gap-3">
     <button
      type="button"
      onClick={onOpenNotifications}
      className="group relative grid h-12 w-12 place-items-center rounded-2xl border border-slate-100 bg-slate-50 text-slate-700 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_14px_30px_rgba(124,58,237,0.12)]"
      aria-label="مشاهده اعلان‌ها"
     >
      <Bell size={21} />
      <span className="absolute right-3 top-3 h-2.5 w-2.5 rounded-full bg-violet-600 ring-2 ring-white" />
      <span className="pointer-events-none absolute -bottom-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-xl bg-slate-950 px-3 py-1.5 text-[11px] font-extrabold text-white opacity-0 shadow-lg transition group-hover:opacity-100">
       اعلان‌ها
      </span>
     </button>

     <div className="relative hidden sm:block">
      <button
       type="button"
       onClick={() => setProfileOpen((prev) => !prev)}
       className={cn(
        "flex items-center gap-3 rounded-[24px] border bg-slate-50 px-3 py-2 shadow-sm transition-all duration-300 hover:border-violet-200 hover:bg-white hover:shadow-[0_14px_30px_rgba(124,58,237,0.10)]",
        profileOpen ? "border-violet-200 bg-white ring-4 ring-violet-100" : "border-slate-100"
       )}
       aria-expanded={profileOpen}
      >
       <ChevronDown size={18} className={cn("text-slate-400 transition-transform duration-300", profileOpen && "rotate-180 text-violet-700")} />
       <div className="text-right">
        <p className="text-sm font-extrabold text-slate-800">سلام، محمد پارسا</p>
        <p className="text-xs font-medium text-slate-500">سازنده فعال</p>
       </div>
       <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-violet-700 to-purple-400 text-sm font-black text-white shadow-[0_10px_25px_rgba(124,58,237,0.18)]">
        MP
       </div>
      </button>

      {profileOpen && (
       <div className="ravaj-animate-dropdown-in absolute left-0 top-[calc(100%+10px)] z-40 w-[260px] overflow-hidden rounded-[24px] border border-violet-100 bg-white p-2 text-right shadow-[0_24px_70px_rgba(76,29,149,0.18)]">
        <div className="mb-2 rounded-[20px] bg-violet-50 p-3">
         <p className="text-sm font-black text-slate-800">محمد پارسا</p>
         <p className="mt-1 text-xs font-bold text-slate-500">پنل سازنده رواج</p>
        </div>
        {[
         { label: "تنظیمات حساب", icon: Settings, action: onOpenSettings, danger: false },
         { label: "خروج از حساب", icon: LogOut, action: onLogout, danger: true },
        ].map((item) => {
         const Icon = item.icon;
         return (
          <button
           key={item.label}
           type="button"
           onClick={() => {
            item.action();
            setProfileOpen(false);
           }}
           className={cn(
            "flex w-full items-center gap-3 rounded-[18px] px-3 py-3 text-sm font-extrabold transition",
            item.danger
             ? "text-rose-600 hover:bg-rose-50 hover:text-rose-700"
             : "text-slate-600 hover:bg-violet-50 hover:text-violet-700"
           )}
          >
           <span
            className={cn(
             "grid h-9 w-9 place-items-center rounded-2xl",
             item.danger ? "bg-rose-50 text-rose-600" : "bg-slate-50 text-violet-700"
            )}
           >
            <Icon size={18} />
           </span>
           {item.label}
          </button>
         );
        })}
       </div>
      )}
     </div>
    </div>
   </div>

   <div className="mt-3 lg:hidden">
    <button
     type="button"
     onClick={onCreateProduct}
     className="group relative flex h-[52px] w-full items-center justify-center gap-3 overflow-hidden rounded-[20px] bg-gradient-to-l from-[#6D28D9] via-[#7C3AED] to-[#A855F7] px-5 text-[14px] font-black text-white shadow-[0_18px_40px_rgba(124,58,237,0.24)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_22px_46px_rgba(124,58,237,0.30)]"
    >
     <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.24),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-130%] group-hover:opacity-100" />
     <span className="relative z-10">ثبت محصول جدید</span>
     <span className="relative z-10 grid h-9 w-9 place-items-center rounded-[14px] bg-white/18 backdrop-blur-sm transition-transform duration-300 group-hover:rotate-90 group-hover:bg-white/24">
      <Plus size={20} strokeWidth={2.7} />
     </span>
    </button>
   </div>
  </header>
 );
}

function StatCard({ item }: { item: (typeof stats)[number] }) {
 const Icon = item.icon;

 return (
  <div className="group relative flex h-full min-h-[218px] flex-col overflow-hidden rounded-[28px] border border-violet-100/80 bg-white px-5 py-4 shadow-[0_14px_40px_rgba(76,29,149,0.05)] transition-all duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_20px_52px_rgba(76,29,149,0.10)]">
   <div className="absolute inset-x-6 top-0 h-px bg-gradient-to-l from-transparent via-violet-200 to-transparent opacity-70" />
   <div className="absolute -left-10 top-0 h-24 w-24 rounded-full bg-violet-100/0 blur-3xl transition-all duration-500 group-hover:bg-violet-100/60" />

   <div className="relative flex items-start justify-between gap-4">
    <div className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-[18px] transition-transform duration-300 group-hover:scale-105", item.tone)}>
     <Icon size={24} />
    </div>

    <div className="min-w-0 flex-1 text-left">
     <p className="truncate text-[14px] font-extrabold text-slate-600 sm:text-[15px]">{item.label}</p>
     <div className="mt-2 w-full overflow-hidden" dir="ltr">
      <h3 className="max-w-full overflow-hidden whitespace-nowrap text-[clamp(2rem,2.05vw,3rem)] leading-none font-black tracking-[-0.065em] text-slate-950 tabular-nums">
       {item.value}
      </h3>
     </div>
    </div>
   </div>

   <p className="relative mt-4 h-[56px] overflow-hidden text-[13.5px] font-semibold leading-7 text-slate-500 [display:-webkit-box] [-webkit-box-orient:vertical] [-webkit-line-clamp:2]">
    {item.helper}
   </p>

   <div className="relative mt-auto flex items-center justify-between border-t border-slate-100 pt-3">
    <span className="text-xs font-extrabold text-emerald-600 transition-transform duration-300 group-hover:-translate-x-0.5">{item.trend}</span>
    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-[0_0_0_4px_rgba(34,197,94,0.10)] transition-transform duration-300 group-hover:scale-110" />
   </div>
  </div>
 );
}

function ActiveLaunch() {
 return (
  <section className="rounded-[32px] border border-violet-100 bg-white p-5 shadow-[0_18px_70px_rgba(76,29,149,0.06)] lg:p-7">
   <SectionTitle
    icon={Sparkles}
    title="وضعیت لانچ فعال"
    subtitle="نگاهی سریع به عملکرد محصولی که اکنون در حال دیده‌شدن است."
    action="بروزرسانی: امروز"
   />

   <div className="mt-6 grid gap-6 xl:grid-cols-[0.95fr_1.15fr]">
    <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-slate-950 via-violet-950 to-violet-600 p-6 text-white shadow-2xl shadow-violet-100">
     <div className="absolute -left-10 -top-10 h-36 w-36 rounded-full bg-white/10 blur-2xl" />
     <div className="absolute bottom-8 left-10 h-20 w-20 rounded-full bg-amber-300/30 blur-2xl" />
     <div className="relative z-10 flex items-center justify-between">
      <span className="rounded-2xl bg-white/15 px-3 py-2 text-xs font-extrabold backdrop-blur">محصول منتخب امروز</span>
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white/15">
       <Check size={27} />
      </div>
     </div>
     <div className="relative z-10 mt-10">
      <h3 className="text-4xl font-black">تسکینو</h3>
      <p className="mt-3 text-sm font-bold text-violet-100">مدیریت کارها و پروژه‌ها</p>
      <p className="mt-5 max-w-md text-sm font-medium leading-8 text-white/75">
       با تسکینو، تیم‌ها همیشه منظم و هماهنگ می‌مانند. سازماندهی وظایف، همکاری تیمی و پیگیری پیشرفت در یک پلتفرم ساده.
      </p>
     </div>
     <div className="relative z-10 mt-8 grid grid-cols-3 gap-3">
      {["رتبه ۳", "۱۲۴ رأی", "۴۸ نظر"].map((label) => (
       <div key={label} className="rounded-2xl bg-white/10 p-3 text-center backdrop-blur">
        <span className="text-sm font-black">{label}</span>
       </div>
      ))}
     </div>
    </div>

    <div className="flex flex-col justify-between rounded-[28px] bg-gradient-to-br from-violet-50 to-white p-5 ring-1 ring-violet-100">
     <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
       <div className="text-right">
        <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-sm font-extrabold text-emerald-600 ring-1 ring-emerald-100">
         <span className="h-2 w-2 rounded-full bg-emerald-500" />
         منتشر شده
        </span>
        <h3 className="mt-5 text-4xl font-black text-slate-950">تسکینو</h3>
        <div className="mt-3 inline-flex rounded-2xl bg-white px-4 py-2 text-sm font-extrabold text-violet-700 ring-1 ring-violet-100">
         SaaS / ابزار
        </div>
       </div>
       <div className="grid h-20 w-20 place-items-center rounded-[28px] bg-gradient-to-br from-violet-700 to-purple-500 text-white shadow-xl shadow-violet-200">
        <ShieldCheck size={40} />
       </div>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
       <Metric label="رتبه امروز" value="۳" icon={Trophy} />
       <Metric label="بازدید" value="۲,۴۵۰" icon={Eye} />
       <Metric label="رأی" value="۱۲۴" icon={Heart} />
       <Metric label="کامنت" value="۴۸" icon={MessageCircle} />
       <Metric label="نرخ تبدیل" value="۵.۱٪" icon={LineChart} />
      </div>
     </div>

     <div className="mt-6 grid gap-3 md:grid-cols-3">
      {[
       { label: "مشاهده محصول", icon: Eye, primary: true },
       { label: "ویرایش محصول", icon: Pencil, primary: false },
       { label: "مشاهده آمار", icon: LineChart, primary: false },
      ].map((action) => {
       const ActionIcon = action.icon;
       return (
        <button
         key={action.label}
         type="button"
         className={cn(
          "group relative flex h-[56px] min-h-[56px] items-center justify-center gap-2 overflow-hidden rounded-[20px] text-sm font-black transition-all duration-300 hover:-translate-y-1 active:translate-y-0",
          action.primary
           ? "bg-gradient-to-l from-[#6D28D9] via-[#7C3AED] to-[#A855F7] text-white shadow-[0_18px_38px_rgba(124,58,237,0.26)] hover:shadow-[0_24px_54px_rgba(124,58,237,0.34)]"
           : "border border-violet-100 bg-white text-slate-700 shadow-sm hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_18px_38px_rgba(124,58,237,0.12)]"
         )}
        >
         <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.28),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-135%] group-hover:opacity-100" />
         <ActionIcon className="relative z-10 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-110" size={20} />
         <span className="relative z-10">{action.label}</span>
        </button>
       );
      })}
     </div>
    </div>
   </div>
  </section>
 );
}

function Metric({ label, value, icon: Icon }: { label: string; value: string; icon: React.ElementType }) {
 return (
  <div className="rounded-2xl border border-violet-100 bg-white p-4 text-center">
   <Icon className="mx-auto text-violet-600" size={22} />
   <p className="mt-3 text-xs font-bold text-slate-500">{label}</p>
   <h4 className="mt-2 text-2xl font-black text-slate-950">{value}</h4>
  </div>
 );
}

function ProductList({ onCreateProduct }: { onCreateProduct?: () => void }) {
 return (
  <section className="ravaj-products-section rounded-[32px] border border-violet-100 bg-white p-5 shadow-[0_18px_70px_rgba(76,29,149,0.06)] lg:p-7">
   <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
    <SectionHeading icon={Box} title="محصولات من" subtitle="لیست محصولاتی که ثبت کرده‌اید و وضعیت آن‌ها" />
    <button
     type="button"
     onClick={onCreateProduct}
     className="flex h-12 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-gradient-to-l from-violet-700 to-purple-500 px-5 text-sm font-extrabold text-white shadow-lg shadow-violet-200 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-violet-200"
    >
     <Plus size={20} />
     ثبت محصول جدید
    </button>
   </div>

   <div className="mt-6 hidden overflow-hidden rounded-[28px] border border-violet-100 lg:block">
    <table className="ravaj-products-table w-full table-fixed border-collapse text-right">
     <colgroup>
      <col className="w-[30%]" />
      <col className="w-[12%]" />
      <col className="w-[14%]" />
      <col className="w-[13%]" />
      <col className="w-[8%]" />
      <col className="w-[8%]" />
      <col className="w-[15%]" />
     </colgroup>
     <thead>
      <tr className="bg-violet-50/70 text-sm font-extrabold text-slate-500">
       <th className="ravaj-product-th p-4">محصول</th>
       <th className="ravaj-product-th p-4">نوع</th>
       <th className="ravaj-product-th p-4">وضعیت</th>
       <th className="ravaj-product-th p-4">بازدید</th>
       <th className="ravaj-product-th p-4">رأی</th>
       <th className="ravaj-product-th p-4">نظر</th>
       <th className="ravaj-product-th p-4">عملیات</th>
      </tr>
     </thead>
     <tbody>
      {products.map((product) => (
       <ProductRow key={product.id} product={product} />
      ))}
     </tbody>
    </table>
   </div>

   <div className="mt-6 grid gap-4 lg:hidden">
    {products.map((product) => (
     <ProductMobileCard key={product.id} product={product} />
    ))}
   </div>
  </section>
 );
}

function ProductRow({ product }: { product: Product }) {
 const Icon = product.icon;
 return (
  <tr className="border-t border-violet-100 transition hover:bg-violet-50/40">
   <td className="ravaj-product-td p-4">
    <div className="flex min-w-0 items-center gap-3">
     <div className={cn("ravaj-product-icon grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white", product.accent)}>
      <Icon size={24} />
     </div>
     <div className="min-w-0">
      <p className="ravaj-product-title truncate font-black text-slate-950">{product.name}</p>
      <p className="ravaj-product-tagline mt-1 text-xs font-semibold text-slate-500">{product.tagline}</p>
     </div>
    </div>
   </td>
   <td className="ravaj-product-td p-4">
    <span className="ravaj-table-pill inline-flex max-w-full whitespace-nowrap rounded-full bg-violet-50 px-3 py-1.5 text-xs font-extrabold text-violet-700">{product.type}</span>
   </td>
   <td className="ravaj-product-td p-4">
    <span className={cn("ravaj-table-pill inline-flex max-w-full whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-extrabold", statusStyles[product.status])}>
     {statusLabels[product.status]}
    </span>
   </td>
   <td className="ravaj-product-td whitespace-nowrap p-4 text-sm font-black text-slate-700">
    {product.views}
    <span className="mr-1 text-xs text-emerald-600">{product.growth}</span>
   </td>
   <td className="ravaj-product-td whitespace-nowrap p-4 text-sm font-black text-slate-700">{product.votes}</td>
   <td className="ravaj-product-td whitespace-nowrap p-4 text-sm font-black text-slate-700">{product.comments}</td>
   <td className="ravaj-product-td p-4">
    <div className="ravaj-product-actions flex items-center gap-2">
     {[
      { label: "ویرایش محصول", icon: Pencil },
      { label: "مشاهده محصول", icon: Eye },
      { label: "ارسال برای بررسی", icon: Send },
     ].map((action) => {
      const ActionIcon = action.icon;
      return (
       <button
        key={action.label}
        type="button"
        title={action.label}
        aria-label={action.label}
        className="ravaj-table-action group/action relative grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-violet-100 text-violet-700 transition hover:-translate-y-0.5 hover:bg-violet-600 hover:text-white hover:shadow-lg hover:shadow-violet-100"
       >
        <ActionIcon size={18} />
        <span className="pointer-events-none absolute -top-9 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-xl bg-slate-950 px-3 py-1.5 text-[11px] font-extrabold text-white opacity-0 shadow-lg transition duration-200 group-hover/action:opacity-100">
         {action.label}
        </span>
       </button>
      );
     })}
    </div>
   </td>
  </tr>
 );
}

function ProductMobileCard({ product }: { product: Product }) {
 const Icon = product.icon;
 return (
  <div className="rounded-[26px] border border-violet-100 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-[0_18px_42px_rgba(124,58,237,0.08)]">
   <div className="flex items-start gap-3">
    <div className={cn("grid h-12 w-12 min-h-[48px] min-w-[48px] place-items-center rounded-2xl bg-gradient-to-br text-white", product.accent)}>
     <Icon size={22} />
    </div>

    <div className="min-w-0 flex-1">
     <div className="flex min-w-0 items-start justify-between gap-2">
      <div className="min-w-0 flex-1 text-right">
       <p className="truncate text-[17px] font-black leading-7 text-slate-950">{product.name}</p>
       <p className="mt-1 line-clamp-2 text-[12.5px] font-semibold leading-6 text-slate-500">{product.tagline}</p>
      </div>
      <span className={cn("shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[10.5px] font-extrabold leading-none", statusStyles[product.status])}>
       {statusLabels[product.status]}
      </span>
     </div>

     <span className="mt-3 inline-flex rounded-full bg-violet-50 px-3 py-1 text-[11px] font-extrabold text-violet-700">
      {product.type}
     </span>
    </div>
   </div>

   <div className="mt-4 grid grid-cols-3 gap-2 text-center">
    <MiniStat label="بازدید" value={product.views} />
    <MiniStat label="رأی" value={String(product.votes)} />
    <MiniStat label="نظر" value={String(product.comments)} />
   </div>
   <div className="mt-4 grid grid-cols-3 gap-2">
    <button className="h-10 rounded-2xl bg-violet-50 text-[12px] font-extrabold text-violet-700 transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-100 hover:shadow-lg hover:shadow-violet-100">ویرایش</button>
    <button className="h-10 rounded-2xl bg-violet-50 text-[12px] font-extrabold text-violet-700 transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-100 hover:shadow-lg hover:shadow-violet-100">مشاهده</button>
    <button className="h-10 rounded-2xl bg-violet-600 text-[12px] font-extrabold text-white shadow-lg shadow-violet-100 transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-700 hover:shadow-xl hover:shadow-violet-200">ارسال</button>
   </div>
  </div>
 );
}

function MiniStat({ label, value }: { label: string; value: string }) {
 return (
  <div className="rounded-2xl bg-slate-50 p-3">
   <p className="text-xs font-bold text-slate-500">{label}</p>
   <p className="mt-1 text-lg font-black text-slate-950">{value}</p>
  </div>
 );
}

function ChecklistPanel() {
 const done = checklist.filter((item) => item.done).length;
 const percent = Math.round((done / checklist.length) * 100);

 return (
  <section className="rounded-[32px] border border-violet-100 bg-white p-5 shadow-[0_18px_70px_rgba(76,29,149,0.06)] lg:p-7">
   <SectionTitle
    icon={Check}
    title="چک‌لیست آماده‌سازی لانچ"
    subtitle="برای لانچ موفق، این موارد را به‌ترتیب تکمیل کنید."
   />

   <div className="mt-6 grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
    <div className="rounded-[28px] bg-gradient-to-br from-violet-50 to-white p-6 text-center ring-1 ring-violet-100">
     <div className="mx-auto grid h-24 w-24 place-items-center rounded-[32px] bg-gradient-to-br from-violet-700 to-purple-400 text-white shadow-xl shadow-violet-200">
      <Check size={44} />
     </div>
     <div
      className="mx-auto mt-7 grid h-44 w-44 place-items-center rounded-full p-3"
      style={{ background: `conic-gradient(#7c3aed ${percent * 3.6}deg, #ede9fe 0deg)` }}
     >
      <div className="grid h-full w-full place-items-center rounded-full bg-white">
       <div>
        <p className="text-5xl font-black text-violet-700">{percent}٪</p>
        <p className="mt-2 text-sm font-extrabold text-violet-700">آماده برای لانچ</p>
       </div>
      </div>
     </div>
     <h3 className="mt-7 text-2xl font-black text-slate-950">آفرین، نزدیک هستی</h3>
     <p className="mt-3 text-sm font-semibold leading-7 text-slate-500">
      {done} مورد از {checklist.length} مورد چک‌لیست لانچ را تکمیل کرده‌اید.
     </p>
     <button className="mt-6 h-[52px] min-h-[52px] w-full rounded-2xl bg-gradient-to-l from-violet-700 to-purple-500 text-sm font-extrabold text-white shadow-lg shadow-violet-200">
      تکمیل موارد باقی‌مانده
     </button>
    </div>

    <div className="relative space-y-3">
     <div className="absolute right-4 top-5 hidden h-[calc(100%-40px)] w-px bg-violet-100 sm:block" />
     {checklist.map((item, index) => (
      <div key={item.title} className="relative flex items-center gap-4 rounded-2xl border border-violet-100 bg-white p-4">
       <span
        className={cn(
         "z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-black",
         item.done ? "bg-emerald-500 text-white" : "bg-white text-violet-400 ring-2 ring-violet-200"
        )}
       >
        {item.done ? <Check size={18} /> : index + 1}
       </span>
       <p className="flex-1 text-sm font-extrabold text-slate-700">{item.title}</p>
      </div>
     ))}
    </div>
   </div>
  </section>
 );
}

function AnalyticsPanel() {
 const timeRanges = [
  { label: "۷ روز اخیر", days: 7, factor: 0.32 },
  { label: "۱۴ روز اخیر", days: 14, factor: 0.58 },
  { label: "۳۰ روز اخیر", days: 30, factor: 1 },
  { label: "۹۰ روز اخیر", days: 90, factor: 2.4 },
 ];

 const analyticsProducts = products.filter((product) => product.status !== "draft");
 const hasMultipleProjects = analyticsProducts.length > 1;
 const [selectedProductId, setSelectedProductId] = useState<string>(hasMultipleProjects ? "all" : String(analyticsProducts[0]?.id ?? "all"));
 const [selectedRange, setSelectedRange] = useState(timeRanges[2]);

 const scopedProducts = selectedProductId === "all" ? analyticsProducts : analyticsProducts.filter((product) => String(product.id) === selectedProductId);
 const totalViews = Math.round(scopedProducts.reduce((sum, product) => sum + Number(product.views.replace(/,/g, "")), 0) * selectedRange.factor);
 const totalVotes = Math.round(scopedProducts.reduce((sum, product) => sum + product.votes, 0) * selectedRange.factor);
 const totalComments = Math.round(scopedProducts.reduce((sum, product) => sum + product.comments, 0) * selectedRange.factor);
 const growth = selectedRange.days === 7 ? "+۸٪" : selectedRange.days === 14 ? "+۱۴٪" : selectedRange.days === 30 ? "+۲۴٪" : "+۳۹٪";
 const selectedProductName = selectedProductId === "all" ? "همه پروژه‌ها" : analyticsProducts.find((product) => String(product.id) === selectedProductId)?.name ?? "همه پروژه‌ها";
 const projectOptions: SelectOption[] = [
  { value: "all", label: "همه پروژه‌ها", helper: "نمایش مجموع عملکرد", icon: Box },
  ...analyticsProducts.map((product) => ({
   value: String(product.id),
   label: product.name,
   helper: statusLabels[product.status],
   icon: product.icon,
  })),
 ];
 const rangeOptions: SelectOption[] = timeRanges.map((range) => ({
  value: String(range.days),
  label: range.label,
  helper: `ضریب گزارش ${range.factor}x`,
  icon: Clock3,
 }));

 return (
  <section className="rounded-[32px] border border-violet-100 bg-white p-5 shadow-[0_18px_70px_rgba(76,29,149,0.06)] lg:p-7">
   <div className="ravaj-analytics-head flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
    <div className="ravaj-analytics-title">
     <SectionHeading icon={LineChart} title="تحلیل عملکرد محصول" subtitle="بررسی روند بازدیدها، تعاملات و منابع ترافیکی محصول شما" />
    </div>
    <div className="ravaj-analytics-filters flex flex-wrap gap-3 md:mr-auto md:justify-end">
     {hasMultipleProjects ? (
      <SmartDropdown
       label="فیلتر پروژه"
       value={selectedProductId}
       options={projectOptions}
       onChange={setSelectedProductId}
       align="left"
      />
     ) : (
      <span className="flex h-12 items-center gap-2 rounded-[20px] border border-violet-100 bg-white px-5 text-sm font-extrabold text-slate-600 shadow-[0_10px_32px_rgba(76,29,149,0.05)]">
       <Box size={18} className="text-violet-700" />
       {analyticsProducts[0]?.name ?? "بدون پروژه"}
      </span>
     )}

     <SmartDropdown
      label="بازه زمانی"
      value={String(selectedRange.days)}
      options={rangeOptions}
      onChange={(value) => setSelectedRange(timeRanges.find((range) => range.days === Number(value)) ?? timeRanges[2])}
      align="left"
     />
    </div>
   </div>

   <div className="mt-5 rounded-[24px] bg-violet-50/60 p-4 text-sm font-extrabold text-violet-700 ring-1 ring-violet-100">
    نمایش آمار «{selectedProductName}» در بازه «{selectedRange.label}»
   </div>

   <div className="mt-6 grid gap-5 md:grid-cols-4">
    <MetricCard title="بازدید" value={totalViews.toLocaleString("fa-IR")} change="+۲۵٪" icon={Eye} tone="text-violet-600 bg-violet-50" />
    <MetricCard title="رأی" value={totalVotes.toLocaleString("fa-IR")} change="+۲۴٪" icon={Heart} tone="text-rose-500 bg-rose-50" />
    <MetricCard title="کامنت" value={totalComments.toLocaleString("fa-IR")} change="+۱۸٪" icon={MessageCircle} tone="text-purple-600 bg-purple-50" />
    <MetricCard title="نرخ رشد" value={growth} change="+۴٪" icon={LineChart} tone="text-emerald-600 bg-emerald-50" />
   </div>

   <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
    <div className="rounded-[28px] border border-violet-100 bg-white p-5">
     <div className="mb-5 flex items-center justify-between">
      <h3 className="text-base font-black text-slate-950 sm:text-lg">روند بازدیدها و رأی‌ها</h3>
      <span className="rounded-full bg-violet-50 px-3 py-1.5 text-xs font-extrabold text-violet-700">{selectedRange.label}</span>
     </div>
     <MiniChart />
     <div className="mt-4 rounded-2xl bg-violet-50/70 p-4 text-sm font-bold text-slate-600">
      بیشترین بازدید برای {selectedProductName} در این بازه ثبت شده است.
     </div>
    </div>

    <div className="rounded-[28px] border border-violet-100 bg-white p-5">
     <h3 className="text-base font-black text-slate-950 sm:text-lg">منابع ترافیک</h3>
     <div className="mx-auto my-7 grid h-44 w-44 place-items-center rounded-full bg-[conic-gradient(#7c3aed_0_42%,#ec4899_42%_66%,#3b82f6_66%_84%,#f59e0b_84%_100%)] p-6">
      <div className="grid h-full w-full place-items-center rounded-full bg-white text-center">
       <div>
        <p className="text-2xl font-black text-slate-950">{totalViews.toLocaleString("fa-IR")}</p>
        <p className="text-xs font-bold text-slate-500">کل بازدیدها</p>
       </div>
      </div>
     </div>
     <div className="space-y-3">
      {trafficSources.map((source) => (
       <div key={source.label} className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
         <span className={cn("h-3 w-3 rounded-full", source.color)} />
         <span className="text-sm font-extrabold text-slate-700">{source.label}</span>
        </div>
        <div className="text-left">
         <span className="ml-2 text-sm font-black text-slate-950">{source.value}</span>
         <span className="text-xs font-bold text-slate-400">{Math.round((totalViews * Number(source.value.replace("٪", ""))) / 100).toLocaleString("fa-IR")}</span>
        </div>
       </div>
      ))}
     </div>
    </div>
   </div>
  </section>
 );
}

function MetricCard({ title, value, change, icon: Icon, tone }: { title: string; value: string; change: string; icon: React.ElementType; tone: string }) {
 return (
  <div className="rounded-[24px] border border-violet-100 bg-white p-5">
   <div className={cn("grid h-[52px] min-h-[52px] w-[52px] min-w-[52px] place-items-center rounded-2xl", tone)}>
    <Icon size={24} />
   </div>
   <p className="mt-4 text-sm font-extrabold text-slate-500">{title}</p>
   <div className="mt-2 flex items-end justify-between gap-3">
    <h3 className="text-3xl font-black text-slate-950">{value}</h3>
    <span className="text-sm font-black text-emerald-600">{change}</span>
   </div>
  </div>
 );
}

function MiniChart() {
 const points = useMemo(() => "0,180 65,125 130,138 195,85 260,105 325,122 390,76 455,95 520,70 585,120 650,90 715,32", []);
 const pinkPoints = useMemo(() => "0,215 65,206 130,210 195,188 260,198 325,196 390,174 455,182 520,165 585,170 650,150 715,112", []);

 return (
  <div className="h-80 w-full overflow-hidden rounded-3xl bg-gradient-to-b from-violet-50/70 to-white p-4">
   <svg viewBox="0 0 760 260" className="h-full w-full" preserveAspectRatio="none">
    {[40, 90, 140, 190, 240].map((y) => (
     <line key={y} x1="0" x2="760" y1={y} y2={y} stroke="#e9d5ff" strokeDasharray="8 10" strokeWidth="1" />
    ))}
    <polyline points={pinkPoints} fill="none" stroke="#ec4899" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" opacity="0.85" />
    <polyline points={points} fill="none" stroke="#7c3aed" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="715" cy="32" r="9" fill="#7c3aed" stroke="white" strokeWidth="5" />
    <circle cx="715" cy="112" r="8" fill="#ec4899" stroke="white" strokeWidth="5" />
   </svg>
  </div>
 );
}

function FeedbackPanel() {
 const [activeFilter, setActiveFilter] = useState<"all" | "unanswered" | "important">("all");
 const [openReplyKey, setOpenReplyKey] = useState<string | null>(null);
 const [replyText, setReplyText] = useState("");

 const tabs = [
  { id: "all" as const, label: "همه", activeClass: "bg-violet-600 text-white shadow-lg shadow-violet-100" },
  { id: "unanswered" as const, label: "پاسخ‌نداده", activeClass: "bg-amber-500 text-white shadow-lg shadow-amber-100" },
  { id: "important" as const, label: "مهم", activeClass: "bg-rose-500 text-white shadow-lg shadow-rose-100" },
 ];

 const filteredComments = comments.filter((comment) => {
  if (activeFilter === "unanswered") return comment.status === "پاسخ داده نشده";
  if (activeFilter === "important") return comment.important;
  return true;
 });

 return (
  <section className="rounded-[32px] border border-violet-100 bg-white p-5 shadow-[0_18px_70px_rgba(76,29,149,0.06)] lg:p-7">
   <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
    <SectionHeading icon={MessageCircle} title="بازخوردها و کامنت‌ها" subtitle="جدیدترین بازخوردهای کاربران درباره محصولات شما" />
    <div className="flex flex-wrap gap-2">
     {tabs.map((tab) => (
      <button
       key={tab.id}
       type="button"
       onClick={() => setActiveFilter(tab.id)}
       className={cn(
        "h-11 rounded-2xl px-5 text-sm font-extrabold transition-all duration-300 hover:-translate-y-0.5",
        activeFilter === tab.id ? tab.activeClass : "border border-violet-100 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
       )}
      >
       {tab.label}
      </button>
     ))}
    </div>
   </div>

   <div className="mt-6 space-y-3">
    {filteredComments.map((comment) => {
     const commentKey = `${comment.user}-${comment.product}`;
     const isReplyOpen = openReplyKey === commentKey;
     return (
      <div key={commentKey} className="rounded-[24px] border border-violet-100 bg-white p-4 transition hover:bg-violet-50/40">
       <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-start gap-3">
         <div className="grid h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-full bg-slate-100 text-sm font-black text-slate-700 sm:h-12 sm:w-12 sm:min-h-[48px] sm:min-w-[48px]">
          {comment.user.slice(0, 1)}
         </div>
         <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
           <h4 className="font-black text-slate-950">{comment.user}</h4>
           <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-extrabold text-violet-700">{comment.product}</span>
           {comment.important && <span className="rounded-full bg-rose-50 px-3 py-1 text-xs font-extrabold text-rose-600">مهم</span>}
          </div>
          <p className="mt-3 text-sm font-semibold leading-7 text-slate-600">{comment.text}</p>
         </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
         <span className="grid h-11 place-items-center rounded-2xl bg-amber-50 px-4 text-xs font-extrabold text-amber-600">
          {comment.status}
         </span>
         <button className="h-11 rounded-2xl border border-violet-200 bg-white px-5 text-sm font-extrabold text-violet-700 transition hover:bg-violet-600 hover:text-white">
          مشاهده محصول
         </button>
         <button
          type="button"
          onClick={() => setOpenReplyKey(isReplyOpen ? null : commentKey)}
          className="h-11 rounded-2xl bg-violet-600 px-5 text-sm font-extrabold text-white shadow-lg shadow-violet-100 transition hover:-translate-y-0.5 hover:bg-violet-700"
         >
          پاسخ
         </button>
        </div>
       </div>

       {isReplyOpen && (
        <div className="mt-4 rounded-[22px] border border-violet-100 bg-violet-50/50 p-4">
         <label className="text-sm font-black text-slate-700">پاسخ شما به {comment.user}</label>
         <textarea
          value={replyText}
          onChange={(event) => setReplyText(event.target.value)}
          rows={4}
          className="mt-3 w-full resize-none rounded-2xl border border-violet-100 bg-white p-4 text-sm font-semibold leading-7 text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
          placeholder="پاسخت را اینجا بنویس..."
         />
         <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={() => setOpenReplyKey(null)} className="h-11 rounded-2xl border border-violet-100 bg-white px-5 text-sm font-extrabold text-slate-600">
           لغو
          </button>
          <button type="button" className="h-11 rounded-2xl bg-violet-600 px-6 text-sm font-extrabold text-white shadow-lg shadow-violet-100 transition hover:-translate-y-0.5 hover:bg-violet-700">
           ارسال پاسخ
          </button>
         </div>
        </div>
       )}
      </div>
     );
    })}
   </div>
  </section>
 );
}

function ActivityPanel() {
 const [settingsOpen, setSettingsOpen] = useState(false);
 const [activeFilter, setActiveFilter] = useState<"all" | "new" | "important">("all");
 const [selectedActivityTitle, setSelectedActivityTitle] = useState(activities[0]?.title ?? "");
 const [notificationSettings, setNotificationSettings] = useState({
  comments: true,
  launches: true,
  weeklyReport: false,
  emailDigest: true,
 });

 const notificationItems = activities.map((activity, index) => ({
  ...activity,
  unread: index < 2,
  important: activity.title.includes("رتبه") || activity.title.includes("منتشر"),
 }));

 const filteredActivities = notificationItems.filter((activity) => {
  if (activeFilter === "new") return activity.unread;
  if (activeFilter === "important") return activity.important;
  return true;
 });


 const toggleSetting = (key: keyof typeof notificationSettings) => {
  setNotificationSettings((prev) => ({ ...prev, [key]: !prev[key] }));
 };

 const filters = [
  { id: "all" as const, label: "همه", count: notificationItems.length, activeClass: "bg-violet-600 text-white shadow-lg shadow-violet-100" },
  { id: "new" as const, label: "جدید", count: notificationItems.filter((item) => item.unread).length, activeClass: "bg-emerald-500 text-white shadow-lg shadow-emerald-100" },
  { id: "important" as const, label: "مهم", count: notificationItems.filter((item) => item.important).length, activeClass: "bg-rose-500 text-white shadow-lg shadow-rose-100" },
 ];

 return (
  <>
   <section className="rounded-[32px] border border-violet-100 bg-white p-5 shadow-[0_18px_70px_rgba(76,29,149,0.06)] lg:p-7">
    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
     <SectionHeading icon={Bell} title="اعلان‌ها و فعالیت‌های اخیر" subtitle="آخرین اعلان‌ها و فعالیت‌های حساب شما در رواج" />
     <div className="flex flex-wrap gap-2">
      {filters.map((filter) => (
       <button
        key={filter.id}
        type="button"
        onClick={() => setActiveFilter(filter.id)}
        className={cn(
         "flex h-11 items-center gap-2 rounded-2xl px-4 text-sm font-extrabold transition-all duration-300 hover:-translate-y-0.5",
         activeFilter === filter.id
          ? filter.activeClass
          : "border border-violet-100 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
        )}
       >
        <span>{filter.label}</span>
        <span className={cn("grid h-6 min-w-6 place-items-center rounded-full px-2 text-xs", activeFilter === filter.id ? "bg-white/18 text-white" : "bg-slate-50 text-violet-700")}>
         {filter.count}
        </span>
       </button>
      ))}
     </div>
    </div>

    <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_0.46fr]">
     <div className="space-y-3">
      {filteredActivities.map((activity) => {
       const Icon = activity.icon;
       const selected = selectedActivityTitle === activity.title;
       return (
        <button
         key={activity.title}
         type="button"
         onClick={() => setSelectedActivityTitle(activity.title)}
         className={cn(
          "group flex w-full flex-col gap-3 rounded-[24px] border p-4 text-right transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg sm:flex-row sm:items-center",
          selected ? "border-violet-200 bg-violet-50/70 shadow-[0_18px_44px_rgba(124,58,237,0.08)]" : "border-violet-100 bg-white hover:bg-violet-50/40 hover:shadow-violet-50"
         )}
        >
         <div className={cn("grid h-12 min-h-[48px] w-12 min-w-[48px] place-items-center rounded-2xl transition sm:h-[52px] sm:min-h-[52px] sm:w-[52px] sm:min-w-[52px]", selected ? "bg-violet-600 text-white" : "bg-violet-50 text-violet-700 group-hover:bg-white")}>
          <Icon size={24} />
         </div>
         <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
           <h4 className="font-black text-slate-950">{activity.title}</h4>
           {activity.unread && <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-black text-emerald-600">جدید</span>}
           {activity.important && <span className="shrink-0 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-black text-rose-600">مهم</span>}
          </div>
          <p className="mt-2 text-[13px] font-semibold leading-7 text-slate-500 sm:mt-1 sm:text-sm">{activity.desc}</p>
         </div>
         <span className="self-end whitespace-nowrap rounded-full bg-slate-50 px-3 py-1 text-[11px] font-bold text-slate-400 sm:self-auto sm:bg-transparent sm:px-0 sm:py-0 sm:text-xs">{activity.time}</span>
        </button>
       );
      })}
     </div>

     <div className="rounded-[28px] bg-gradient-to-br from-violet-50 to-white p-6 text-center ring-1 ring-violet-100">
      <div className="mx-auto grid h-28 w-28 place-items-center rounded-full bg-gradient-to-br from-violet-700 to-purple-400 text-white shadow-xl shadow-violet-200">
       <Bell size={46} />
      </div>
      <div className="mt-6 grid gap-3">
       <MiniStat label="اعلان جدید" value={notificationItems.filter((item) => item.unread).length.toLocaleString("fa-IR")} />
       <MiniStat label="فعالیت مهم" value={notificationItems.filter((item) => item.important).length.toLocaleString("fa-IR")} />
       <MiniStat label="کل اعلان‌ها" value={notificationItems.length.toLocaleString("fa-IR")} />
      </div>


      <button
       type="button"
       onClick={() => setSettingsOpen(true)}
       className="group relative mt-5 flex h-[52px] min-h-[52px] w-full items-center justify-center gap-2 overflow-hidden rounded-[20px] bg-gradient-to-l from-[#6D28D9] via-[#7C3AED] to-[#A855F7] text-sm font-extrabold text-white shadow-[0_18px_40px_rgba(124,58,237,0.24)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_54px_rgba(124,58,237,0.34)]"
      >
       <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.28),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-135%] group-hover:opacity-100" />
       <Settings size={19} className="relative z-10 transition-transform duration-300 group-hover:rotate-45" />
       <span className="relative z-10">تنظیمات اعلان‌ها</span>
      </button>
     </div>
    </div>
   </section>

   {settingsOpen && (
    <NotificationSettingsModal
     settings={notificationSettings}
     onToggle={toggleSetting}
     onClose={() => setSettingsOpen(false)}
    />
   )}
  </>
 );
}

function NotificationSettingsModal({
 settings,
 onToggle,
 onClose,
}: {
 settings: { comments: boolean; launches: boolean; weeklyReport: boolean; emailDigest: boolean };
 onToggle: (key: keyof NotificationSettingsModalProps) => void;
 onClose: () => void;
}) {
 const rows: Array<{ key: keyof NotificationSettingsModalProps; title: string; desc: string; icon: React.ElementType }> = [
  { key: "comments", title: "کامنت و بازخورد جدید", desc: "وقتی کاربری نظر یا بازخورد تازه ثبت کرد خبر بده.", icon: MessageCircle },
  { key: "launches", title: "تغییر وضعیت لانچ", desc: "تأیید، انتشار، رد شدن یا تغییر رتبه لانچ را نمایش بده.", icon: Rocket },
  { key: "weeklyReport", title: "گزارش هفتگی عملکرد", desc: "هر هفته خلاصه بازدید، رأی و کامنت محصولات را بفرست.", icon: LineChart },
  { key: "emailDigest", title: "خلاصه ایمیلی", desc: "اعلان‌های مهم را به صورت خلاصه ایمیلی دریافت کن.", icon: Send },
 ];

 return (
  <ViewportPortal>
  <div className="ravaj-animate-fade-in pointer-events-none fixed inset-0 z-[9999] grid place-items-center bg-transparent p-4">
   <button type="button" aria-label="بستن تنظیمات اعلان" onClick={onClose} className="pointer-events-auto absolute inset-0 bg-transparent" />
   <div className="ravaj-animate-modal-in pointer-events-auto relative w-full max-w-[560px] overflow-hidden rounded-[34px] border border-violet-100 bg-white p-5 shadow-[0_34px_100px_rgba(15,23,42,0.20)] lg:p-6">
    <div className="pointer-events-none absolute -right-24 -top-24 h-52 w-52 rounded-full bg-violet-200/70 blur-3xl" />
    <div className="pointer-events-none absolute -left-20 bottom-0 h-44 w-44 rounded-full bg-amber-100/70 blur-3xl" />

    <div className="relative flex items-start justify-between gap-4">
     <div className="flex items-start gap-3 text-right">
      <div className="grid h-[52px] min-h-[52px] w-[52px] min-w-[52px] place-items-center rounded-[20px] bg-violet-50 text-violet-700">
       <Bell size={24} />
      </div>
      <div>
       <h3 className="text-2xl font-black text-slate-950">تنظیمات اعلان‌ها</h3>
       <p className="mt-2 text-sm font-semibold leading-7 text-slate-500">مشخص کن کدام اعلان‌ها برایت فعال باشند.</p>
      </div>
     </div>
     <button
      type="button"
      onClick={onClose}
      className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-slate-50 text-slate-600 transition hover:rotate-90 hover:bg-violet-50 hover:text-violet-700"
      aria-label="بستن"
     >
      <X size={20} />
     </button>
    </div>

    <div className="relative mt-6 space-y-3">
     {rows.map((row) => {
      const Icon = row.icon;
      const enabled = settings[row.key];
      return (
       <button
        key={row.key}
        type="button"
        onClick={() => onToggle(row.key)}
        className={cn(
         "flex w-full items-center justify-between gap-4 rounded-[24px] border p-4 text-right transition-all duration-300 hover:-translate-y-0.5",
         enabled ? "border-violet-100 bg-violet-50/70 shadow-[0_14px_34px_rgba(124,58,237,0.08)]" : "border-slate-100 bg-slate-50/70 hover:bg-white"
        )}
       >
        <span className="flex min-w-0 items-center gap-3">
         <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl", enabled ? "bg-white text-violet-700" : "bg-white text-slate-400")}>
          <Icon size={21} />
         </span>
         <span className="min-w-0">
          <span className="block text-sm font-black text-slate-800">{row.title}</span>
          <span className="mt-1 block text-xs font-semibold leading-6 text-slate-500">{row.desc}</span>
         </span>
        </span>
        <span className={cn("relative h-9 w-16 shrink-0 rounded-full p-1 transition", enabled ? "bg-violet-600" : "bg-slate-200")}>
         <span className={cn("absolute top-1 h-7 w-7 rounded-full bg-white shadow transition-all duration-300", enabled ? "right-8" : "right-1")} />
        </span>
       </button>
      );
     })}
    </div>

    <div className="relative mt-6 flex flex-col gap-3 sm:flex-row">
     <button
      type="button"
      onClick={onClose}
      className="h-12 flex-1 rounded-2xl bg-gradient-to-l from-violet-700 to-purple-500 text-sm font-black text-white shadow-lg shadow-violet-100 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-violet-100"
     >
      ذخیره تنظیمات
     </button>
     <button
      type="button"
      onClick={onClose}
      className="h-12 flex-1 rounded-2xl border border-violet-100 bg-white text-sm font-black text-slate-600 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
     >
      بستن
     </button>
    </div>
   </div>
  </div>
 
  </ViewportPortal>);
}

type NotificationSettingsModalProps = {
 comments: boolean;
 launches: boolean;
 weeklyReport: boolean;
 emailDigest: boolean;
};

function GrowthCTA() {
 return (
  <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
   <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-violet-700 to-purple-500 p-8 text-white shadow-2xl shadow-violet-100">
    <div className="absolute -bottom-16 -left-16 h-52 w-52 rounded-full bg-white/15 blur-3xl" />
    <div className="relative z-10">
     <div className="grid h-20 w-20 place-items-center rounded-[28px] bg-white/15 backdrop-blur">
      <Plus size={44} />
     </div>
     <h3 className="mt-8 text-3xl font-black leading-relaxed">محصول جدیدت را معرفی کن</h3>
     <p className="mt-4 max-w-md text-sm font-semibold leading-8 text-white/80">
      محصولت را لانچ کن و در میان کاربران رواج دیده شو.
     </p>
     <button className="mt-8 h-14 rounded-2xl bg-white px-8 text-base font-black text-violet-700 shadow-xl shadow-violet-900/10">
      ثبت محصول جدید
     </button>
    </div>
   </div>

   <div className="rounded-[32px] border border-violet-100 bg-white p-6 shadow-[0_18px_70px_rgba(76,29,149,0.06)]">
    <SectionHeading icon={Sparkles} title="پیشنهاد برای بهتر دیده‌شدن" subtitle="با انجام این پیشنهادها، شانس دیده‌شدن و رشد محصولات بیشتر می‌شود." />
    <div className="mt-5 space-y-3">
     {[
      { title: "تصویر کاور را کامل‌تر کن", desc: "یک تصویر جذاب، اولین چیزی است که توجه کاربر را جلب می‌کند.", icon: Eye },
      { title: "حداقل ۳ تصویر به گالری اضافه کن", desc: "گالری کامل، اعتماد کاربر را بیشتر جلب می‌کند.", icon: Bookmark },
      { title: "توضیح محصول را کوتاه‌تر و شفاف‌تر کن", desc: "کاربرها سریع تصمیم می‌گیرند؛ واضح و مختصر بنویس.", icon: Pencil },
      { title: "زمان لانچ پیشنهادی: شنبه ساعت ۱۰ صبح", desc: "بر اساس رفتار کاربران، بهترین زمان برای لانچ شماست.", icon: Clock3 },
     ].map((tip) => {
      const Icon = tip.icon;
      return (
       <div key={tip.title} className="flex items-center gap-4 rounded-2xl border border-violet-100 bg-white p-4 transition hover:bg-violet-50/50">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-50 text-violet-700">
         <Icon size={22} />
        </div>
        <div className="flex-1">
         <h4 className="text-sm font-black text-slate-950">{tip.title}</h4>
         <p className="mt-1 text-xs font-semibold leading-6 text-slate-500">{tip.desc}</p>
        </div>
        <ChevronLeft size={20} className="text-slate-300" />
       </div>
      );
     })}
    </div>
   </div>
  </section>
 );
}

function SectionTitle({ icon: Icon, title, subtitle, action }: { icon: React.ElementType; title: string; subtitle: string; action?: string }) {
 return (
  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
   <SectionHeading icon={Icon} title={title} subtitle={subtitle} />
   {action && (
    <button className="flex h-11 items-center justify-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 text-sm font-extrabold text-slate-600">
     <Clock3 size={18} className="text-violet-600" />
     {action}
    </button>
   )}
  </div>
 );
}

function SectionHeading({ icon: Icon, title, subtitle }: { icon: React.ElementType; title: string; subtitle: string }) {
 return (
  <div className="flex items-start gap-3 text-right">
   <div className="mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 sm:h-11 sm:w-11">
    <Icon size={21} className="sm:h-[22px] sm:w-[22px]" />
   </div>
   <div className="min-w-0">
    <h2 className="text-[21px] font-black leading-9 text-slate-950 sm:text-2xl sm:leading-10">{title}</h2>
    <p className="mt-1.5 text-[13px] font-semibold leading-6 text-slate-500 sm:mt-2 sm:text-sm">{subtitle}</p>
   </div>
  </div>
 );
}


function CreateProductSection() {
 const [productName, setProductName] = useState("تسکینو");
 const [productType, setProductType] = useState("SaaS");
 const [tagline, setTagline] = useState("مدیریت ساده کارها برای تیم‌های کوچک");
 const [description, setDescription] = useState("تسکینو کمک می‌کند وظایف، پروژه‌ها و همکاری تیمی در یک فضای ساده و قابل پیگیری مدیریت شوند.");
 const [productLink, setProductLink] = useState("https://taskino.app");
 const [launchTime, setLaunchTime] = useState("شنبه ساعت ۱۰ صبح");

 const fieldLabelClass = "block min-w-0 space-y-2";
 const fieldTitleClass = "block text-sm font-black text-slate-700";
 const inputClass =
  "block h-[56px] w-full min-w-0 rounded-[20px] border border-violet-100 bg-white/95 px-4 text-sm font-bold text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-violet-300 focus:bg-white focus:ring-4 focus:ring-violet-100";
 const textareaClass =
  "block min-h-[150px] w-full min-w-0 resize-y rounded-[20px] border border-violet-100 bg-white/95 px-4 py-4 text-sm font-bold leading-8 text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-violet-300 focus:bg-white focus:ring-4 focus:ring-violet-100";

 const checklist = [
  { label: "نام محصول", done: Boolean(productName.trim()) },
  { label: "نوع محصول", done: Boolean(productType.trim()) },
  { label: "شعار کوتاه", done: Boolean(tagline.trim()) },
  { label: "توضیح محصول", done: description.trim().length > 30 },
  { label: "لینک محصول", done: productLink.trim().startsWith("http") },
 ];

 const completedCount = checklist.filter((item) => item.done).length;
 const progress = Math.round((completedCount / checklist.length) * 100);

 return (
  <section className="relative overflow-hidden rounded-[28px] border border-violet-100 bg-white p-4 shadow-[0_18px_70px_rgba(76,29,149,0.06)] sm:rounded-[34px] sm:p-5 lg:p-6 xl:p-7">
   <div className="absolute -left-20 top-0 h-64 w-64 rounded-full bg-violet-100/60 blur-3xl" />
   <div className="absolute bottom-0 right-0 h-56 w-56 rounded-full bg-amber-100/50 blur-3xl" />

   <div dir="ltr" className="relative z-10 grid min-w-0 items-start gap-5 xl:grid-cols-[380px_minmax(0,1fr)]">
    <div dir="rtl" className="min-w-0 space-y-5 xl:col-start-2 xl:row-start-1">
     <div className="rounded-[26px] border border-violet-100 bg-gradient-to-l from-violet-50 via-white to-white p-4 sm:rounded-[30px] sm:p-5">
      <div className="flex min-w-0 flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
       <SectionHeading
        icon={PackagePlus}
        title="ثبت محصول جدید"
        subtitle="محصولت را با یک فرم تمیز، مرحله‌به‌مرحله و آماده بررسی ثبت کن."
       />
       <div className="flex w-full items-center justify-between gap-3 rounded-[22px] bg-white px-4 py-3 shadow-sm ring-1 ring-violet-100 sm:w-auto sm:justify-start">
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
         <Sparkles size={22} />
        </div>
        <div className="text-right">
         <p className="text-xs font-black text-slate-400">آمادگی فرم</p>
         <p className="text-base font-black text-slate-950 sm:text-lg">{progress.toLocaleString("fa-IR")}٪</p>
        </div>
       </div>
      </div>

      <div className="mt-5 h-3 overflow-hidden rounded-full bg-violet-100">
       <div
        className="h-full rounded-full bg-gradient-to-l from-violet-700 to-purple-400 transition-all duration-500"
        style={{ width: `${progress}%` }}
       />
      </div>
     </div>

     <div className="rounded-[26px] border border-violet-100 bg-white/90 p-4 shadow-sm backdrop-blur sm:rounded-[30px] sm:p-5">
      <div className="mb-5 flex min-w-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
       <div className="min-w-0">
        <h3 className="text-xl font-black text-slate-950 sm:text-2xl">اطلاعات اصلی محصول</h3>
        <p className="mt-2 text-sm font-semibold leading-7 text-slate-500">این اطلاعات در صفحه عمومی محصول نمایش داده می‌شود.</p>
       </div>
       <span className="inline-flex h-10 w-fit shrink-0 items-center gap-2 rounded-2xl bg-emerald-50 px-4 text-xs font-black text-emerald-600 ring-1 ring-emerald-100">
        <Check size={16} />
        پیش‌نویس خودکار فعال
       </span>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
       <label className={fieldLabelClass}>
        <span className={fieldTitleClass}>نام محصول</span>
        <input value={productName} onChange={(event) => setProductName(event.target.value)} className={inputClass} placeholder="مثلاً تسکینو" />
       </label>

       <label className={fieldLabelClass}>
        <span className={fieldTitleClass}>نوع محصول</span>
        <div className="relative">
         <select value={productType} onChange={(event) => setProductType(event.target.value)} className={cn(inputClass, "appearance-none pl-11")}> 
          <option>اپلیکیشن</option>
          <option>وب‌سایت</option>
          <option>SaaS</option>
          <option>مقاله</option>
          <option>محصول فیزیکی</option>
         </select>
         <ChevronDown className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
        </div>
       </label>

       <label className={fieldLabelClass}>
        <span className={fieldTitleClass}>شعار کوتاه</span>
        <input value={tagline} onChange={(event) => setTagline(event.target.value)} className={inputClass} placeholder="یک جمله کوتاه و جذاب درباره محصول" />
       </label>

       <label className={fieldLabelClass}>
        <span className={fieldTitleClass}>لینک محصول</span>
        <input dir="ltr" value={productLink} onChange={(event) => setProductLink(event.target.value)} className={cn(inputClass, "text-left")} placeholder="https://example.com" />
       </label>

       <label className={cn(fieldLabelClass, "lg:col-span-2")}>
        <span className={fieldTitleClass}>توضیح محصول</span>
        <textarea
         value={description}
         onChange={(event) => setDescription(event.target.value)}
         className={textareaClass}
         placeholder="محصولت چه مشکلی را حل می‌کند و چرا باید دیده شود؟"
        />
       </label>

       <label className={cn(fieldLabelClass, "lg:col-span-2 xl:col-span-1")}>
        <span className={fieldTitleClass}>زمان پیشنهادی لانچ</span>
        <input value={launchTime} onChange={(event) => setLaunchTime(event.target.value)} className={inputClass} placeholder="شنبه ساعت ۱۰ صبح" />
       </label>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
       <button type="button" className="group relative h-[56px] overflow-hidden rounded-[20px] bg-gradient-to-l from-[#6D28D9] via-[#7C3AED] to-[#A855F7] px-6 text-sm font-black text-white shadow-[0_18px_42px_rgba(124,58,237,0.28)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_56px_rgba(124,58,237,0.35)]">
        <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.28),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-135%] group-hover:opacity-100" />
        <span className="relative z-10 inline-flex items-center gap-2">
         <Send size={19} className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
         ارسال برای بررسی
        </span>
       </button>
       <button type="button" className="h-[56px] rounded-[20px] border border-violet-100 bg-white px-6 text-sm font-black text-violet-700 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-violet-200 hover:bg-violet-50 hover:shadow-[0_18px_38px_rgba(124,58,237,0.12)]">
        ذخیره پیش‌نویس
       </button>
      </div>
     </div>
    </div>

    <aside dir="rtl" className="min-w-0 space-y-5 xl:sticky xl:top-0 xl:col-start-1 xl:row-start-1 xl:self-start">
     <div className="rounded-[26px] border border-violet-100 bg-white/90 p-4 shadow-sm backdrop-blur sm:rounded-[30px] sm:p-5">
      <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-slate-950 via-violet-950 to-violet-600 p-5 text-white shadow-xl shadow-violet-100 sm:rounded-[26px]">
       <div className="absolute -left-12 -top-12 h-32 w-32 rounded-full bg-white/15 blur-2xl" />
       <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-white/15 backdrop-blur">
         <Box size={28} />
        </div>
        <span className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-black backdrop-blur">پیش‌نمایش</span>
       </div>
       <h3 className="relative z-10 mt-8 break-words text-2xl font-black sm:text-3xl">{productName || "نام محصول"}</h3>
       <p className="relative z-10 mt-2 text-sm font-bold text-violet-100">{productType || "نوع محصول"}</p>
       <p className="relative z-10 mt-4 min-h-[56px] text-sm font-semibold leading-7 text-white/75">{tagline || "شعار کوتاه محصول اینجا نمایش داده می‌شود."}</p>
      </div>

      <button type="button" className="mt-5 grid h-36 w-full place-items-center rounded-[24px] border border-dashed border-violet-200 bg-violet-50/70 text-center transition hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50 hover:shadow-[0_18px_40px_rgba(124,58,237,0.10)]">
       <span>
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white text-violet-700 shadow-sm">
         <Plus size={26} />
        </span>
        <span className="mt-3 block text-sm font-black text-slate-700">افزودن تصویر کاور</span>
        <span className="mt-1 block text-xs font-semibold text-slate-400">PNG یا JPG با نسبت ۱۶:۹</span>
       </span>
      </button>
     </div>

     <div className="rounded-[26px] border border-violet-100 bg-white/90 p-4 shadow-sm backdrop-blur sm:rounded-[30px] sm:p-5">
      <h3 className="text-base font-black text-slate-950 sm:text-lg">چک‌لیست آماده‌سازی</h3>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 2xl:grid-cols-1">
       {checklist.map((item) => (
        <div key={item.label} className={cn("flex items-center justify-between gap-3 rounded-2xl p-3 transition", item.done ? "bg-emerald-50/70" : "bg-slate-50")}>
         <span className={cn("text-sm font-extrabold", item.done ? "text-emerald-700" : "text-slate-500")}>{item.label}</span>
         <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full", item.done ? "bg-emerald-500 text-white" : "bg-white text-slate-300 ring-1 ring-slate-100")}>
          <Check size={16} />
         </span>
        </div>
       ))}
      </div>
     </div>
    </aside>
   </div>
  </section>
 );
}

function ToggleRow({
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
 icon: React.ElementType;
}) {
 return (
  <button
   type="button"
   onClick={onChange}
   className={cn(
    "group flex w-full items-center justify-between gap-4 rounded-[24px] border p-4 text-right transition-all duration-300 hover:-translate-y-0.5",
    checked
     ? "border-violet-100 bg-violet-50/80 shadow-[0_14px_34px_rgba(124,58,237,0.08)]"
     : "border-slate-100 bg-slate-50/80 hover:border-violet-100 hover:bg-white"
   )}
  >
   <span className="flex min-w-0 items-center gap-3">
    <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl transition", checked ? "bg-white text-violet-700" : "bg-white text-slate-400 group-hover:text-violet-700")}>
     <Icon size={21} />
    </span>
    <span className="min-w-0">
     <span className="block text-sm font-black text-slate-800">{title}</span>
     <span className="mt-1 block text-xs font-semibold leading-6 text-slate-500">{desc}</span>
    </span>
   </span>
   <span className={cn("relative h-9 w-16 shrink-0 rounded-full p-1 transition", checked ? "bg-violet-600" : "bg-slate-200") }>
    <span className={cn("absolute top-1 h-7 w-7 rounded-full bg-white shadow transition-all duration-300", checked ? "right-8" : "right-1")} />
   </span>
  </button>
 );
}

function SettingsField({
 label,
 value,
 icon: Icon,
 placeholder,
 dir = "rtl",
}: {
 label: string;
 value: string;
 icon: React.ElementType;
 placeholder?: string;
 dir?: "rtl" | "ltr";
}) {
 return (
  <label className="block text-right">
   <span className="mb-2 block text-sm font-black text-slate-700">{label}</span>
   <span className="flex h-[56px] items-center gap-3 rounded-[22px] border border-violet-100 bg-white px-4 shadow-[0_10px_30px_rgba(76,29,149,0.04)] transition focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
    <Icon size={20} className="shrink-0 text-violet-600" />
    <input
     dir={dir}
     defaultValue={value}
     placeholder={placeholder}
     className="h-full min-w-0 flex-1 bg-transparent text-sm font-extrabold text-slate-700 outline-none placeholder:text-slate-300"
    />
   </span>
  </label>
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

function ProfileAvatarModal({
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
 onUploadAvatar: (event: React.ChangeEvent<HTMLInputElement>) => void;
 onClose: () => void;
}) {
 const [activeTab, setActiveTab] = useState<"upload" | "ready">("ready");

 return (
  <ViewportPortal>
  <div className="ravaj-animate-fade-in pointer-events-none fixed inset-0 z-[9999] flex items-center justify-center bg-transparent px-3 py-4" dir="rtl" role="dialog" aria-modal="true">
   <button type="button" className="pointer-events-auto absolute inset-0 cursor-default bg-transparent" onClick={onClose} aria-label="بستن انتخاب تصویر پروفایل" />

   <div className="ravaj-animate-modal-in pointer-events-auto relative max-h-[calc(100dvh-28px)] w-full max-w-[760px] overflow-hidden rounded-[28px] border border-violet-100 bg-white text-right shadow-[0_34px_110px_rgba(15,23,42,0.22)] sm:rounded-[34px]">
    <div className="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-violet-100/90 blur-3xl" />
    <div className="pointer-events-none absolute -bottom-24 left-8 h-52 w-52 rounded-full bg-amber-100/70 blur-3xl" />
    <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-l from-transparent via-violet-200 to-transparent" />

    <div className="relative grid md:grid-cols-[230px_1fr]">
     <div className="hidden border-l border-violet-100/80 bg-gradient-to-b from-violet-50/95 to-white p-5 md:block">
      <div className="flex h-full min-h-[330px] flex-col justify-between rounded-[26px] border border-white/80 bg-white/70 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
       <div>
        <span className="inline-flex rounded-full bg-white px-3 py-2 text-xs font-black text-violet-700 shadow-sm">پیش‌نمایش پروفایل</span>
        <div className="mx-auto mt-7 grid h-28 w-28 place-items-center overflow-hidden rounded-[34px] text-3xl font-black text-white shadow-[0_24px_52px_rgba(124,58,237,0.25)]" style={{ background: selectedAvatar.background }}>
         {uploadedAvatar ? <img src={uploadedAvatar} alt="پروفایل انتخاب‌شده" className="h-full w-full object-cover" /> : selectedAvatar.initials}
        </div>
        <p className="mt-5 text-center text-sm font-black text-slate-800">محمد پارسا</p>
        <p className="mt-1 text-center text-xs font-bold text-slate-500">سازنده فعال رواج</p>
       </div>
       <div className="rounded-[22px] bg-violet-50 px-4 py-3 text-center text-xs font-bold leading-6 text-slate-500">
        عکس انتخاب‌شده در هدر، کارت پروفایل و بخش تنظیمات نمایش داده می‌شود.
       </div>
      </div>
     </div>

     <div className="relative p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
       <div className="flex min-w-0 items-center gap-3">
        <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-[22px] text-lg font-black text-white shadow-[0_16px_32px_rgba(124,58,237,0.20)] md:hidden" style={{ background: selectedAvatar.background }}>
         {uploadedAvatar ? <img src={uploadedAvatar} alt="پروفایل انتخاب‌شده" className="h-full w-full object-cover" /> : selectedAvatar.initials}
        </div>
        <div className="min-w-0">
         <h3 className="text-xl font-black text-slate-950 sm:text-2xl">انتخاب تصویر پروفایل</h3>
         <p className="mt-1 text-xs font-bold leading-6 text-slate-500 sm:text-sm">عکس آپلود کن یا یک آواتار آماده انتخاب کن.</p>
        </div>
       </div>
       <button type="button" onClick={onClose} className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-slate-50 text-slate-500 transition hover:bg-violet-50 hover:text-violet-700" aria-label="بستن">
        <X size={21} />
       </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 rounded-[20px] border border-violet-100 bg-violet-50/70 p-1.5">
       <button type="button" onClick={() => setActiveTab("upload")} className={cn("h-11 rounded-[16px] text-xs font-black transition-all duration-300 sm:text-sm", activeTab === "upload" ? "bg-white text-violet-700 shadow-[0_12px_28px_rgba(124,58,237,0.12)]" : "text-slate-500 hover:bg-white/70 hover:text-violet-700")}>آپلود عکس</button>
       <button type="button" onClick={() => setActiveTab("ready")} className={cn("h-11 rounded-[16px] text-xs font-black transition-all duration-300 sm:text-sm", activeTab === "ready" ? "bg-white text-violet-700 shadow-[0_12px_28px_rgba(124,58,237,0.12)]" : "text-slate-500 hover:bg-white/70 hover:text-violet-700")}>آواتار آماده</button>
      </div>

      <div className="mt-4">
       {activeTab === "upload" ? (
        <label className="group flex min-h-[126px] cursor-pointer items-center gap-4 rounded-[24px] border border-dashed border-violet-200 bg-slate-50/80 p-4 transition hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50/60 sm:min-h-[150px]">
         <input type="file" accept="image/*" onChange={onUploadAvatar} className="hidden" />
         <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-[26px] bg-white text-violet-700 shadow-[0_18px_38px_rgba(124,58,237,0.10)] sm:h-24 sm:w-24">
          {uploadedAvatar ? <img src={uploadedAvatar} alt="پیش‌نمایش عکس پروفایل" className="h-full w-full object-cover" /> : <UploadCloud size={32} />}
         </div>
         <div className="min-w-0">
          <p className="text-sm font-black text-slate-800 sm:text-base">برای انتخاب عکس کلیک کن</p>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">PNG یا JPG مناسب است و بعد از انتخاب، پیش‌نمایش همین‌جا نمایش داده می‌شود.</p>
         </div>
        </label>
       ) : (
        <div className="grid grid-cols-3 gap-2">
         {readyAvatars.map((avatar) => {
          const isSelected = !uploadedAvatar && selectedAvatarId === avatar.id;
          return (
           <button
            key={avatar.id}
            type="button"
            onClick={() => onSelectAvatar(avatar.id)}
            className={cn(
             "group relative flex min-h-[78px] flex-col items-center justify-center gap-2 rounded-[20px] border p-2 text-center transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_16px_34px_rgba(76,29,149,0.10)] sm:min-h-[92px] sm:rounded-[24px]",
             isSelected ? "border-violet-300 bg-violet-50 shadow-[0_16px_34px_rgba(124,58,237,0.10)]" : "border-slate-100 bg-slate-50 hover:border-violet-100 hover:bg-white"
            )}
           >
            <div className="grid h-10 w-10 place-items-center rounded-[15px] text-sm font-black text-white shadow-[0_12px_26px_rgba(76,29,149,0.16)] sm:h-12 sm:w-12 sm:rounded-[18px] sm:text-base" style={{ background: avatar.background }}>{avatar.initials}</div>
            <span className="max-w-full truncate text-[11px] font-black text-slate-700 sm:text-xs">{avatar.label}</span>
            <span className={cn("absolute left-2 top-2 grid h-6 w-6 place-items-center rounded-full transition", isSelected ? "bg-violet-600 text-white" : "bg-white text-slate-300 group-hover:text-violet-600")}>
             <Check size={14} />
            </span>
           </button>
          );
         })}
        </div>
       )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
       <button type="button" onClick={onClose} className="group relative h-[48px] overflow-hidden rounded-[18px] bg-gradient-to-l from-violet-700 to-purple-500 text-sm font-black text-white shadow-[0_18px_38px_rgba(124,58,237,0.22)] transition hover:-translate-y-0.5 hover:shadow-[0_24px_52px_rgba(124,58,237,0.30)]">
        <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.24),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-130%] group-hover:opacity-100" />
        <span className="relative">ثبت تصویر</span>
       </button>
       <button type="button" onClick={onClose} className="h-[48px] rounded-[18px] border border-violet-100 bg-white text-sm font-black text-slate-600 transition hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700">انصراف</button>
      </div>
     </div>
    </div>
   </div>
  </div>
 
  </ViewportPortal>);
}

function SettingsPanel() {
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

 const toggle = (key: keyof typeof settings) => setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
 const selectedAvatar = readyAvatars.find((avatar) => avatar.id === selectedAvatarId) ?? readyAvatars[0];
 const handleSelectAvatar = (id: string) => {
  setSelectedAvatarId(id);
  setUploadedAvatar(null);
 };
 const handleUploadAvatar = (event: React.ChangeEvent<HTMLInputElement>) => {
  const file = event.target.files?.[0];
  if (!file) return;
  setUploadedAvatar(URL.createObjectURL(file));
 };

 return (
  <>
   <section className="space-y-5">
    <div className="relative overflow-hidden rounded-[34px] border border-violet-100 bg-white p-5 shadow-[0_18px_70px_rgba(76,29,149,0.06)] lg:p-7">
     <div className="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-violet-100/80 blur-3xl" />
     <div className="relative flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
      <div className="flex min-w-0 flex-1 items-start gap-3 text-right sm:gap-4">
       <div className="grid h-12 w-12 shrink-0 place-items-center rounded-[20px] bg-violet-50 text-violet-700 sm:h-14 sm:w-14 sm:rounded-[22px] xl:h-16 xl:w-16 xl:rounded-[24px]">
        <Settings size={28} className="sm:h-[30px] sm:w-[30px]" />
       </div>
       <div>
        <h2 className="text-2xl font-black leading-tight text-slate-950 sm:text-3xl xl:text-4xl">تنظیمات حساب</h2>
        <p className="mt-2 max-w-3xl text-xs font-semibold leading-7 text-slate-500 sm:text-sm lg:text-[15px] xl:text-base">
         اطلاعات پنل سازنده، امنیت حساب، اعلان‌ها و ترجیحات نمایش داشبوردت را از این بخش مدیریت کن.
        </p>
       </div>
      </div>
      <div className="flex w-full items-center justify-center gap-2 rounded-[22px] border border-emerald-100 bg-emerald-50 px-3 py-3 text-emerald-700 sm:w-fit sm:gap-3 sm:rounded-[24px] sm:px-4 xl:shrink-0">
       <CheckCircle2 size={22} />
       <span className="text-xs font-black sm:text-sm">حساب فعال و تایید شده</span>
      </div>
     </div>
    </div>

    <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
     <div className="rounded-[34px] border border-violet-100 bg-white p-5 shadow-[0_18px_70px_rgba(76,29,149,0.06)] lg:p-6">
      <div className="mb-6 flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:justify-between sm:text-right">
       <div className="min-w-0 sm:order-1">
        <h3 className="text-xl font-black leading-tight text-slate-950 sm:text-2xl">اطلاعات پروفایل</h3>
        <p className="mt-2 text-xs font-semibold leading-7 text-slate-500 sm:text-sm">این اطلاعات در حساب سازنده و بخش‌های عمومی نمایش داده می‌شود.</p>
       </div>
       <button
        type="button"
        onClick={() => setAvatarModalOpen(true)}
        className="group relative grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-[28px] text-lg font-black text-white shadow-[0_18px_38px_rgba(124,58,237,0.22)] transition hover:-translate-y-1 hover:shadow-[0_26px_52px_rgba(124,58,237,0.30)] sm:order-2 sm:h-16 sm:w-16 sm:rounded-[24px]"
        style={{ background: selectedAvatar.background }}
        aria-label="انتخاب تصویر پروفایل"
       >
        {uploadedAvatar ? <img src={uploadedAvatar} alt="تصویر پروفایل" className="h-full w-full object-cover" /> : selectedAvatar.initials}
        <span className="absolute bottom-1.5 left-1.5 grid h-7 w-7 place-items-center rounded-full bg-white/95 text-violet-700 shadow-lg transition group-hover:scale-110">
         <Pencil size={14} />
        </span>
       </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
       <SettingsField label="نام نمایشی" value="محمد پارسا" icon={User} />
       <SettingsField label="ایمیل حساب" value="mohammad@ravaj.app" icon={Mail} dir="ltr" />
       <SettingsField label="شماره تماس" value="09123456789" icon={Phone} dir="ltr" />
       <SettingsField label="آدرس صفحه سازنده" value="ravaj.app/@mohammad" icon={Globe2} dir="ltr" />
      </div>

      <label className="mt-4 block text-right">
       <span className="mb-2 block text-sm font-black text-slate-700">معرفی کوتاه</span>
       <textarea
        dir="rtl"
        defaultValue="سازنده محصولات دیجیتال و علاقه‌مند به رشد محصول‌های تازه در رواج."
        className="min-h-[130px] w-full resize-none rounded-[24px] border border-violet-100 bg-white p-4 text-sm font-semibold leading-8 text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
       />
      </label>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
       <button className="group relative h-13 min-h-[52px] flex-1 overflow-hidden rounded-[20px] bg-gradient-to-l from-violet-700 to-purple-500 text-sm font-black text-white shadow-[0_18px_38px_rgba(124,58,237,0.22)] transition hover:-translate-y-0.5 hover:shadow-[0_24px_52px_rgba(124,58,237,0.30)]">
        <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.24),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-130%] group-hover:opacity-100" />
        <span className="relative">ذخیره تغییرات</span>
       </button>
       <button className="h-13 min-h-[52px] flex-1 rounded-[20px] border border-violet-100 bg-white text-sm font-black text-slate-600 transition hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700">
        لغو تغییرات
       </button>
      </div>
     </div>

     <div className="space-y-5">
      <div className="rounded-[34px] border border-violet-100 bg-white p-5 shadow-[0_18px_70px_rgba(76,29,149,0.06)] lg:p-6">
       <div className="mb-5 flex items-center gap-3 text-right">
        <div className="grid h-12 w-12 place-items-center rounded-[20px] bg-violet-50 text-violet-700"><Bell size={22} /></div>
        <div>
         <h3 className="text-xl font-black text-slate-950">اعلان‌ها</h3>
         <p className="mt-1 text-xs font-bold text-slate-500">انتخاب کن چه پیام‌هایی دریافت کنی.</p>
        </div>
       </div>
       <div className="space-y-3">
        <ToggleRow title="بازخورد محصولات" desc="کامنت و رأی جدید را نمایش بده." checked={settings.productUpdates} onChange={() => toggle("productUpdates")} icon={MessageCircle} />
        <ToggleRow title="گزارش هفتگی" desc="خلاصه عملکرد محصولات هر هفته ارسال شود." checked={settings.weeklyDigest} onChange={() => toggle("weeklyDigest")} icon={LineChart} />
        <ToggleRow title="وضعیت لانچ" desc="تأیید، انتشار یا رد شدن لانچ را خبر بده." checked={settings.launchStatus} onChange={() => toggle("launchStatus")} icon={Rocket} />
        <ToggleRow title="خلاصه ایمیلی" desc="اعلان‌های مهم به ایمیل هم ارسال شوند." checked={settings.emailAlerts} onChange={() => toggle("emailAlerts")} icon={Send} />
       </div>
      </div>

      <div className="rounded-[34px] border border-violet-100 bg-white p-5 shadow-[0_18px_70px_rgba(76,29,149,0.06)] lg:p-6">
       <div className="mb-5 flex items-center gap-3 text-right">
        <div className="grid h-12 w-12 place-items-center rounded-[20px] bg-slate-50 text-slate-700"><Lock size={22} /></div>
        <div>
         <h3 className="text-xl font-black text-slate-950">امنیت و نمایش</h3>
         <p className="mt-1 text-xs font-bold text-slate-500">کنترل دسترسی و نمایش پروفایل.</p>
        </div>
       </div>
       <div className="space-y-3">
        <ToggleRow title="ورود دومرحله‌ای" desc="برای امنیت بیشتر حساب فعال شود." checked={settings.twoFactor} onChange={() => toggle("twoFactor")} icon={ShieldCheck} />
        <ToggleRow title="پروفایل عمومی" desc="صفحه سازنده برای کاربران قابل مشاهده باشد." checked={settings.publicProfile} onChange={() => toggle("publicProfile")} icon={Eye} />
       </div>
      </div>
     </div>
    </div>
   </section>

   {avatarModalOpen && (
    <ProfileAvatarModal
     selectedAvatar={selectedAvatar}
     selectedAvatarId={selectedAvatarId}
     uploadedAvatar={uploadedAvatar}
     onSelectAvatar={handleSelectAvatar}
     onUploadAvatar={handleUploadAvatar}
     onClose={() => setAvatarModalOpen(false)}
    />
   )}
  </>
 );
}



type TicketMessage = {
 from: "user" | "support";
 text: string;
 time: string;
};

const supportTickets: Array<{
 id: number;
 title: string;
 status: string;
 tone: string;
 time: string;
 messages: TicketMessage[];
}> = [
 {
  id: 1,
  title: "مشکل در آپلود تصویر محصول",
  status: "در حال بررسی",
  tone: "bg-amber-50 text-amber-600 border-amber-100",
  time: "۲ ساعت پیش",
  messages: [
   { from: "user", text: "سلام، هنگام آپلود تصویر محصول خطا می‌گیرم و تصویر در گالری ذخیره نمی‌شود.", time: "۲ ساعت پیش" },
   { from: "support", text: "سلام محمد جان، لطفاً حجم تصویر و فرمت فایل را بررسی کن. اگر زیر ۲ مگابایت است، همین‌جا تصویر را دوباره ارسال کن تا بررسی کنیم.", time: "۱ ساعت پیش" },
  ],
 },
 {
  id: 2,
  title: "درخواست تغییر زمان لانچ تسکینو",
  status: "پاسخ داده شد",
  tone: "bg-emerald-50 text-emerald-600 border-emerald-100",
  time: "دیروز",
  messages: [
   { from: "user", text: "می‌خواهم زمان لانچ تسکینو از شنبه ساعت ۱۰ صبح به یکشنبه تغییر کند.", time: "دیروز" },
   { from: "support", text: "زمان پیشنهادی ثبت شد و روی برنامه لانچ محصول اعمال شد. قبل از انتشار نهایی دوباره قابل ویرایش است.", time: "دیروز" },
  ],
 },
 {
  id: 3,
  title: "سؤال درباره قوانین انتشار",
  status: "باز",
  tone: "bg-violet-50 text-violet-700 border-violet-100",
  time: "۳ روز پیش",
  messages: [
   { from: "user", text: "برای محصولی که هنوز نسخه عمومی ندارد، می‌توانم صفحه پیش‌ثبت‌نام منتشر کنم؟", time: "۳ روز پیش" },
   { from: "support", text: "بله، اگر توضیح محصول، تصویر کاور و مسیر دسترسی اولیه مشخص باشد می‌توانی آن را به صورت پیش‌نویس لانچ ثبت کنی.", time: "۲ روز پیش" },
  ],
 },
];

const faqItems = [
 { q: "بررسی محصول چقدر طول می‌کشد؟", a: "معمولاً محصولات در کمتر از ۲۴ ساعت کاری بررسی می‌شوند، اما برای محصولات کامل‌تر سریع‌تر انجام می‌شود." },
 { q: "بعد از رد شدن محصول چه کار کنم؟", a: "علت رد شدن در اعلان‌ها و تیکت نمایش داده می‌شود. بعد از اصلاح موارد، می‌توانی دوباره برای بررسی ارسال کنی." },
 { q: "چطور محصولم بیشتر دیده شود؟", a: "توضیح کامل، تصویر واضح، زمان مناسب لانچ و پاسخ سریع به کامنت‌ها بیشترین تاثیر را روی دیده شدن دارند." },
];

function SupportPanel() {
 const [query, setQuery] = useState("");
 const [category, setCategory] = useState("launch");
 const [priority, setPriority] = useState("normal");
 const [openFaq, setOpenFaq] = useState<string | null>(faqItems[0]?.q ?? null);
 const [selectedTicketId, setSelectedTicketId] = useState(supportTickets[0]?.id ?? 1);
 const [supportView, setSupportView] = useState<"overview" | "ticket">("overview");
 const [ticketInput, setTicketInput] = useState("");
 const [ticketMessages, setTicketMessages] = useState<Record<number, TicketMessage[]>>(() =>
  supportTickets.reduce<Record<number, TicketMessage[]>>((acc, ticket) => {
   acc[ticket.id] = ticket.messages;
   return acc;
  }, {})
 );
 const filteredFaq = faqItems.filter((item) => `${item.q} ${item.a}`.includes(query.trim()));
 const shownFaq = query.trim() ? filteredFaq : faqItems;
 const selectedTicket = supportTickets.find((ticket) => ticket.id === selectedTicketId) ?? supportTickets[0];
 const selectedMessages = selectedTicket ? ticketMessages[selectedTicket.id] ?? [] : [];
 const scrollToSupportTop = () => {
  if (typeof window === "undefined") return;
  window.requestAnimationFrame(() => {
   window.requestAnimationFrame(() => {
    const supportTop = document.getElementById("ravaj-support-top");
    if (supportTop) {
     supportTop.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
     window.scrollTo({ top: 0, behavior: "smooth" });
    }
   });
  });
 };
 const openTicketPage = (ticketId: number) => {
  setSelectedTicketId(ticketId);
  setSupportView("ticket");
  scrollToSupportTop();
 };
 const backToSupportOverview = () => {
  setSupportView("overview");
  scrollToSupportTop();
 };
 const sendTicketMessage = () => {
  if (!selectedTicket) return;
  const text = ticketInput.trim();
  if (!text) return;
  setTicketMessages((prev) => ({
   ...prev,
   [selectedTicket.id]: [...(prev[selectedTicket.id] ?? []), { from: "user", text, time: "همین حالا" }],
  }));
  setTicketInput("");
 };

 if (supportView === "ticket" && selectedTicket) {
  return (
   <section id="ravaj-support-top" className="scroll-mt-4 space-y-5 animate-in fade-in slide-in-from-bottom-3 duration-500">
    <div className="ravaj-support-ticket-hero relative overflow-hidden rounded-[34px] border border-violet-100 bg-white p-4 shadow-[0_18px_70px_rgba(76,29,149,0.06)] sm:p-5 lg:p-5 xl:p-7">
     <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-violet-100/80 blur-3xl" />
     <div className="pointer-events-none absolute -left-16 bottom-0 h-40 w-40 rounded-full bg-amber-100/60 blur-3xl" />
     <div className="relative flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between xl:gap-5">
      <div className="flex min-w-0 flex-1 flex-col items-stretch gap-3 text-right sm:flex-row sm:items-start sm:gap-4">
       <div className="hidden h-14 w-14 shrink-0 place-items-center rounded-[22px] bg-violet-50 text-violet-700 sm:grid sm:h-16 sm:w-16 sm:rounded-[24px]">
        <FileQuestion size={28} className="sm:h-[31px] sm:w-[31px]" />
       </div>
       <div className="min-w-0 flex-1 text-right">
        <div className="mb-3 flex w-full items-center justify-between gap-3 sm:mb-2 xl:mb-3">
         <div className="grid h-12 w-12 shrink-0 place-items-center rounded-[19px] bg-violet-50 text-violet-700 sm:hidden">
          <FileQuestion size={25} />
         </div>
         <button
          type="button"
          onClick={backToSupportOverview}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-[17px] border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 shadow-[0_10px_26px_rgba(76,29,149,0.05)] transition hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 sm:h-10 sm:flex-none sm:justify-start sm:shadow-none"
         >
          <ChevronLeft size={16} className="rotate-180" />
          بازگشت به پشتیبانی
         </button>
        </div>
        <h2 className="text-[25px] font-black leading-tight text-slate-950 sm:text-3xl xl:text-4xl">{selectedTicket.title}</h2>
        <p className="mt-2 w-full max-w-none text-right text-xs font-semibold leading-7 text-slate-500 sm:text-sm xl:text-base">
         این صفحه مخصوص همین تیکت است؛ پیام‌ها، وضعیت بررسی و پاسخ جدیدت را بدون شلوغ شدن صفحه پشتیبانی مدیریت کن.
        </p>
       </div>
      </div>
      <div className="flex w-full flex-wrap items-center gap-2 xl:w-auto xl:shrink-0 xl:justify-end">
       <span className={cn("rounded-2xl border px-4 py-2 text-xs font-black", selectedTicket.tone)}>{selectedTicket.status}</span>
       <span className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-2 text-xs font-black text-slate-500">آخرین تغییر: {selectedTicket.time}</span>
      </div>
     </div>
    </div>

    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
     <div className="overflow-hidden rounded-[34px] border border-violet-100 bg-white shadow-[0_18px_70px_rgba(76,29,149,0.06)]">
      <div className="flex flex-col gap-3 border-b border-violet-100 bg-violet-50/70 p-4 text-right sm:flex-row sm:items-center sm:justify-between lg:p-5">
       <div className="min-w-0">
        <p className="text-lg font-black text-slate-950">گفت‌وگوی تیکت</p>
        <p className="mt-1 text-xs font-bold text-slate-500">پاسخ‌ها به صورت جداگانه داخل این صفحه نمایش داده می‌شوند.</p>
       </div>
       <span className="w-fit rounded-2xl border border-violet-100 bg-white px-4 py-2 text-xs font-black text-violet-700">#{selectedTicket.id.toString().padStart(3, "0")}</span>
      </div>

      <div className="min-h-[260px] space-y-4 overflow-visible bg-white p-4 ravaj-sidebar-scroll sm:p-5 xl:max-h-[520px] xl:min-h-[360px] xl:overflow-y-auto">
       {selectedMessages.map((message, index) => {
        const isUser = message.from === "user";
        return (
         <div key={`${message.time}-${index}`} className={cn("flex", isUser ? "justify-start" : "justify-end")}>
          <div className={cn("max-w-[92%] rounded-[24px] px-4 py-3 text-right shadow-sm sm:max-w-[78%]", isUser ? "bg-violet-600 text-white shadow-[0_16px_34px_rgba(124,58,237,0.20)]" : "border border-slate-100 bg-slate-50 text-slate-700")}>
           <div className="mb-2 flex items-center gap-2">
            <span className={cn("h-2 w-2 rounded-full", isUser ? "bg-violet-200" : "bg-emerald-400")} />
            <span className={cn("text-[11px] font-black", isUser ? "text-violet-100" : "text-slate-400")}>{isUser ? "شما" : "پشتیبانی رواج"}</span>
           </div>
           <p className="text-sm font-bold leading-7">{message.text}</p>
           <p className={cn("mt-2 text-[11px] font-black", isUser ? "text-violet-100" : "text-slate-400")}>{message.time}</p>
          </div>
         </div>
        );
       })}
      </div>

      <div className="border-t border-violet-100 bg-slate-50/70 p-3 sm:p-4">
       <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <textarea
         value={ticketInput}
         onChange={(event) => setTicketInput(event.target.value)}
         placeholder="پاسخ جدیدت را برای این تیکت بنویس..."
         className="min-h-[110px] flex-1 resize-none rounded-[24px] border border-violet-100 bg-white p-4 text-sm font-semibold leading-7 text-slate-700 outline-none transition placeholder:text-slate-300 focus:border-violet-300 focus:ring-4 focus:ring-violet-100 sm:min-h-[64px]"
        />
        <button
         type="button"
         onClick={sendTicketMessage}
         className="group relative h-[56px] min-w-[138px] overflow-hidden rounded-[20px] bg-gradient-to-l from-violet-700 to-purple-500 px-5 text-sm font-black text-white shadow-[0_18px_38px_rgba(124,58,237,0.22)] transition hover:-translate-y-0.5 hover:shadow-[0_24px_52px_rgba(124,58,237,0.30)]"
        >
         <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.24),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-130%] group-hover:opacity-100" />
         <span className="relative flex items-center justify-center gap-2"><Send size={18} /> ارسال پاسخ</span>
        </button>
       </div>
      </div>
     </div>

     <aside className="space-y-4">
      <div className="rounded-[30px] border border-violet-100 bg-white p-5 text-right shadow-[0_18px_70px_rgba(76,29,149,0.06)]">
       <h3 className="text-lg font-black text-slate-950">خلاصه تیکت</h3>
       <div className="mt-4 space-y-3">
        <div className="rounded-[22px] bg-slate-50 p-4"><p className="text-xs font-bold text-slate-400">موضوع</p><p className="mt-1 text-sm font-black text-slate-800">{selectedTicket.title}</p></div>
        <div className="rounded-[22px] bg-slate-50 p-4"><p className="text-xs font-bold text-slate-400">وضعیت</p><span className={cn("mt-2 inline-flex rounded-2xl border px-3 py-2 text-xs font-black", selectedTicket.tone)}>{selectedTicket.status}</span></div>
        <div className="rounded-[22px] bg-slate-50 p-4"><p className="text-xs font-bold text-slate-400">تعداد پیام‌ها</p><p className="mt-1 text-sm font-black text-slate-800">{selectedMessages.length} پیام</p></div>
       </div>
      </div>

      <div className="rounded-[30px] border border-violet-100 bg-white p-5 text-right shadow-[0_18px_70px_rgba(76,29,149,0.06)]">
       <h3 className="text-lg font-black text-slate-950">تیکت‌های دیگر</h3>
       <div className="mt-4 space-y-2">
        {supportTickets.filter((ticket) => ticket.id !== selectedTicket.id).map((ticket) => (
         <button
          key={ticket.id}
          type="button"
          onClick={() => openTicketPage(ticket.id)}
          className="flex w-full items-center justify-between gap-3 rounded-[20px] border border-slate-100 bg-slate-50/70 p-3 text-right transition hover:-translate-y-0.5 hover:border-violet-100 hover:bg-violet-50"
         >
          <span className="min-w-0 truncate text-xs font-black text-slate-700">{ticket.title}</span>
          <ChevronLeft size={16} className="shrink-0 text-violet-600" />
         </button>
        ))}
       </div>
      </div>
     </aside>
    </div>
   </section>
  );
 }

 return (
  <section id="ravaj-support-top" className="scroll-mt-4 space-y-5 animate-in fade-in slide-in-from-bottom-3 duration-500">
   <div className="relative overflow-hidden rounded-[34px] border border-violet-100 bg-white p-5 shadow-[0_18px_70px_rgba(76,29,149,0.06)] lg:p-7">
    <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-violet-100/80 blur-3xl" />
    <div className="relative flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
     <div className="flex min-w-0 flex-1 items-start gap-3 text-right sm:gap-4">
      <div className="grid h-14 w-14 shrink-0 place-items-center rounded-[22px] bg-violet-50 text-violet-700 sm:h-16 sm:w-16 sm:rounded-[24px]">
       <LifeBuoy size={28} className="sm:h-[31px] sm:w-[31px]" />
      </div>
      <div>
       <h2 className="text-2xl font-black leading-tight text-slate-950 sm:text-3xl xl:text-4xl">پشتیبانی رواج</h2>
       <p className="mt-2 max-w-3xl text-xs font-semibold leading-7 text-slate-500 sm:text-sm lg:text-[15px] xl:text-base">
        سوالت را بپرس، وضعیت تیکت‌ها را پیگیری کن و راهنماهای سریع برای لانچ و مدیریت محصول را ببین.
       </p>
      </div>
     </div>
     <div className="grid w-full grid-cols-3 gap-2 rounded-[24px] border border-violet-100 bg-violet-50/60 p-2 text-center sm:w-fit sm:rounded-[26px] xl:min-w-[230px] xl:shrink-0">
      <div className="rounded-[18px] bg-white px-2 py-2.5 sm:rounded-[20px] sm:px-4 sm:py-3"><p className="text-base font-black text-slate-950 sm:text-lg">۳</p><p className="text-[10px] font-bold text-slate-500 sm:text-[11px]">تیکت</p></div>
      <div className="rounded-[18px] bg-white px-2 py-2.5 sm:rounded-[20px] sm:px-4 sm:py-3"><p className="text-base font-black text-emerald-600 sm:text-lg">۱</p><p className="text-[10px] font-bold text-slate-500 sm:text-[11px]">پاسخ</p></div>
      <div className="rounded-[18px] bg-white px-2 py-2.5 sm:rounded-[20px] sm:px-4 sm:py-3"><p className="text-base font-black text-amber-600 sm:text-lg">۲h</p><p className="text-[10px] font-bold text-slate-500 sm:text-[11px]">میانگین</p></div>
     </div>
    </div>
   </div>

   <div className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
    <div className="space-y-5">
     <div className="rounded-[34px] border border-violet-100 bg-white p-5 shadow-[0_18px_70px_rgba(76,29,149,0.06)] lg:p-6">
      <div className="mb-5 flex items-center gap-3 text-right">
       <div className="grid h-12 w-12 place-items-center rounded-[20px] bg-violet-50 text-violet-700"><MessageCircle size={22} /></div>
       <div>
        <h3 className="text-xl font-black text-slate-950">ثبت درخواست جدید</h3>
        <p className="mt-1 text-xs font-bold text-slate-500">تیم رواج از همین بخش پاسخ می‌دهد.</p>
       </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
       <label className="block text-right">
        <span className="mb-2 block text-sm font-black text-slate-700">موضوع</span>
        <input className="h-[54px] w-full rounded-[22px] border border-violet-100 bg-white px-4 text-sm font-extrabold text-slate-700 outline-none transition focus:border-violet-300 focus:ring-4 focus:ring-violet-100" defaultValue="مشکل در انتشار محصول" />
       </label>
       <label className="block text-right">
        <span className="mb-2 block text-sm font-black text-slate-700">دسته‌بندی</span>
        <SmartDropdown
         label="دسته‌بندی"
         value={category}
         onChange={setCategory}
         options={[
          { value: "launch", label: "لانچ محصول", icon: Rocket },
          { value: "account", label: "حساب کاربری", icon: User },
          { value: "billing", label: "پرداخت و پلن", icon: WalletCards },
          { value: "bug", label: "گزارش مشکل", icon: HelpCircle },
         ]}
        />
       </label>
      </div>
      <label className="mt-4 block text-right">
       <span className="mb-2 block text-sm font-black text-slate-700">توضیحات</span>
       <textarea
        className="min-h-[150px] w-full resize-none rounded-[24px] border border-violet-100 bg-white p-4 text-sm font-semibold leading-8 text-slate-700 outline-none transition placeholder:text-slate-300 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
        defaultValue="سلام، برای انتشار محصولم نیاز به بررسی یک مشکل دارم..."
       />
      </label>
      <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
       <label className="block text-right">
        <span className="mb-2 block text-sm font-black text-slate-700">اولویت</span>
        <div className="grid grid-cols-3 gap-2 rounded-[22px] border border-violet-100 bg-slate-50 p-2">
         {[
          ["low", "عادی"],
          ["normal", "مهم"],
          ["urgent", "فوری"],
         ].map(([value, label]) => (
          <button
           key={value}
           type="button"
           onClick={() => setPriority(value)}
           className={cn("h-11 rounded-[16px] text-xs font-black transition", priority === value ? "bg-violet-600 text-white shadow-[0_12px_24px_rgba(124,58,237,0.22)]" : "text-slate-500 hover:bg-white hover:text-violet-700")}
          >
           {label}
          </button>
         ))}
        </div>
       </label>
       <button className="flex h-[54px] items-center justify-center gap-2 rounded-[20px] border border-violet-100 bg-white px-5 text-sm font-black text-violet-700 transition hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50">
        <UploadCloud size={20} />
        پیوست فایل
       </button>
      </div>
      <button className="group relative mt-5 h-[54px] w-full overflow-hidden rounded-[20px] bg-gradient-to-l from-violet-700 to-purple-500 text-sm font-black text-white shadow-[0_18px_38px_rgba(124,58,237,0.22)] transition hover:-translate-y-0.5 hover:shadow-[0_24px_52px_rgba(124,58,237,0.30)]">
       <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.24),transparent)] opacity-0 transition duration-700 group-hover:translate-x-[-130%] group-hover:opacity-100" />
       <span className="relative">ارسال درخواست پشتیبانی</span>
      </button>
     </div>
    </div>

    <div className="space-y-5">
     <div className="rounded-[34px] border border-violet-100 bg-white p-5 shadow-[0_18px_70px_rgba(76,29,149,0.06)] lg:p-6">
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
       <div className="flex items-center gap-3 text-right">
        <div className="grid h-12 w-12 place-items-center rounded-[20px] bg-violet-50 text-violet-700"><FileQuestion size={22} /></div>
        <div>
         <h3 className="text-xl font-black text-slate-950">تیکت‌های اخیر</h3>
         <p className="mt-1 text-xs font-bold text-slate-500">هر تیکت در یک صفحه جدا داخل همین داشبورد باز می‌شود.</p>
        </div>
       </div>
       <span className="h-11 rounded-[18px] border border-violet-100 bg-violet-50 px-4 py-3 text-xs font-black text-violet-700">۳ تیکت فعال</span>
      </div>
      <div className="space-y-3">
       {supportTickets.map((ticket) => (
        <button
         key={ticket.id}
         type="button"
         onClick={() => openTicketPage(ticket.id)}
         className="group flex w-full items-center justify-between gap-3 rounded-[24px] border border-slate-100 bg-slate-50/70 p-4 text-right transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-white hover:shadow-[0_14px_34px_rgba(76,29,149,0.08)]"
        >
         <div className="min-w-0">
          <p className="truncate text-sm font-black text-slate-800 transition group-hover:text-violet-800">{ticket.title}</p>
          <p className="mt-1 text-xs font-bold text-slate-400">آخرین پیام: {ticket.time}</p>
         </div>
         <div className="flex shrink-0 items-center gap-2">
          <span className={cn("rounded-2xl border px-3 py-2 text-xs font-black", ticket.tone)}>{ticket.status}</span>
          <span className="grid h-9 w-9 place-items-center rounded-2xl bg-white text-violet-700 shadow-sm transition group-hover:-translate-x-0.5 group-hover:bg-violet-600 group-hover:text-white">
           <ChevronLeft size={18} />
          </span>
         </div>
        </button>
       ))}
      </div>
     </div>

     <div className="rounded-[34px] border border-violet-100 bg-white p-5 shadow-[0_18px_70px_rgba(76,29,149,0.06)] lg:p-6">
      <div className="mb-5 flex items-center gap-3 text-right">
       <div className="grid h-12 w-12 place-items-center rounded-[20px] bg-slate-50 text-slate-700"><BookOpen size={22} /></div>
       <div>
        <h3 className="text-xl font-black text-slate-950">راهنمای سریع</h3>
        <p className="mt-1 text-xs font-bold text-slate-500">جواب سوال‌های پرتکرار.</p>
       </div>
      </div>
      <div className="relative mb-4 flex h-[52px] items-center gap-3 rounded-[20px] border border-violet-100 bg-white px-4 shadow-[0_10px_30px_rgba(76,29,149,0.04)]">
       <Search size={20} className="text-violet-600" />
       <input value={query} onChange={(event) => setQuery(event.target.value)} className="h-full min-w-0 flex-1 bg-transparent text-sm font-bold text-slate-700 outline-none placeholder:text-slate-300" placeholder="جستجو در سوالات..." />
      </div>
      <div className="space-y-3">
       {shownFaq.map((item) => {
        const isOpen = openFaq === item.q;
        return (
         <div
          key={item.q}
          className={cn(
           "group overflow-hidden rounded-[24px] border p-4 text-right transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
           isOpen
            ? "border-violet-100 bg-violet-50/60 shadow-[0_18px_44px_rgba(124,58,237,0.08)]"
            : "border-slate-100 bg-slate-50/70 hover:-translate-y-0.5 hover:border-violet-100 hover:bg-white hover:shadow-[0_14px_34px_rgba(76,29,149,0.06)]"
          )}
         >
          <button
           type="button"
           onClick={() => setOpenFaq(isOpen ? null : item.q)}
           className="flex w-full items-center justify-between gap-3 text-right text-sm font-black text-slate-800 outline-none"
          >
           <span>{item.q}</span>
           <span
            className={cn(
             "grid h-8 w-8 shrink-0 place-items-center rounded-full transition-all duration-500",
             isOpen ? "rotate-180 bg-violet-100 text-violet-700" : "bg-white text-slate-400 group-hover:text-violet-700"
            )}
           >
            <ChevronDown size={18} />
           </span>
          </button>

          <div
           className={cn(
            "grid transition-[grid-template-rows,opacity,margin] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]",
            isOpen ? "mt-3 grid-rows-[1fr] opacity-100" : "mt-0 grid-rows-[0fr] opacity-0"
           )}
          >
           <div className="min-h-0 overflow-hidden">
            <p
             className={cn(
              "border-t border-violet-100/70 pt-3 text-xs font-semibold leading-7 text-slate-500 transition-all duration-500",
              isOpen ? "translate-y-0" : "-translate-y-2"
             )}
            >
             {item.a}
            </p>
           </div>
          </div>
         </div>
        );
       })}
      </div>
     </div>
    </div>
   </div>
  </section>
 );
}



export default function RavajDashboardPage() {
 const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
 const [activePage, setActivePage] = useState<PageKey>("dashboard");
 const [logoutOpen, setLogoutOpen] = useState(false);

 const openLogoutModal = () => {
  setMobileSidebarOpen(false);
  setLogoutOpen(true);
 };

 const handleNavigate = (page: PageKey) => {
  setActivePage(page);
  setMobileSidebarOpen(false);
 };

 const showCreateProduct = () => handleNavigate("create-product");

 const renderActiveContent = () => {
  switch (activePage) {
   case "create-product":
    return <CreateProductSection />;
   case "products":
    return <ProductList onCreateProduct={showCreateProduct} />;
   case "launches":
    return (
     <>
      <ActiveLaunch />
      <ChecklistPanel />
     </>
    );
   case "analytics":
    return <AnalyticsPanel />;
   case "feedback":
    return <FeedbackPanel />;
   case "notifications":
    return <ActivityPanel />;
   case "settings":
    return <SettingsPanel />;
   case "support":
    return <SupportPanel />;
   case "dashboard":
   default:
    return (
     <>
      <section className="relative overflow-hidden rounded-[32px] border border-violet-100/80 bg-white/90 p-5 shadow-[0_18px_70px_rgba(76,29,149,0.06)] backdrop-blur-xl lg:p-7">
       <div className="absolute left-0 top-0 h-40 w-40 rounded-full bg-violet-100/50 blur-3xl" />
       <div className="absolute bottom-0 right-0 h-36 w-36 rounded-full bg-amber-100/40 blur-3xl" />
       <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
         <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-4 py-2 text-sm font-extrabold text-amber-600 ring-1 ring-amber-100">
          <Sparkles size={18} />
          داشبورد سازنده محصول
         </div>
         <h1 className="mt-5 text-3xl font-black leading-tight text-slate-950 lg:text-5xl">
          محصولاتت چقدر دیده شده‌اند؟
         </h1>
         <p className="mt-4 max-w-2xl text-sm font-semibold leading-8 text-slate-500 lg:text-base">
          وضعیت لانچ، بازدید، رأی‌ها، بازخورد کاربران و قدم بعدی برای رشد محصولاتت را یک‌جا ببین.
         </p>
        </div>
        <button
         type="button"
         onClick={showCreateProduct}
         className="ravaj-dashboard-hero-create group/button relative flex h-[54px] min-h-[54px] shrink-0 items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-[20px] bg-gradient-to-l from-[#6D28D9] via-[#7C3AED] to-[#A855F7] px-6 text-sm font-extrabold text-white shadow-[0_18px_40px_rgba(124,58,237,0.25)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_24px_52px_rgba(124,58,237,0.34)]"
        >
         <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.26),transparent)] opacity-0 transition duration-700 group-hover/button:translate-x-[-135%] group-hover/button:opacity-100" />
         <Plus size={21} className="relative z-10 transition-transform duration-300 group-hover/button:rotate-90" />
         <span className="relative z-10 whitespace-nowrap">ثبت محصول جدید</span>
        </button>
       </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
       {stats.map((item) => (
        <StatCard key={item.label} item={item} />
       ))}
      </section>
     </>
    );
  }
 };

 return (
  <main dir="rtl" className="min-h-screen bg-[#fbfaff] text-slate-900">
   <style>{`
    @keyframes ravajFadeIn {
     from { opacity: 0; }
     to { opacity: 1; }
    }

    @keyframes ravajModalIn {
     from { opacity: 0; transform: translate3d(0, 18px, 0) scale(0.94); filter: blur(8px); }
     to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); filter: blur(0); }
    }

    @keyframes ravajPageIn {
     from { opacity: 0; transform: translate3d(-18px, 0, 0) scale(0.985); filter: blur(6px); }
     to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); filter: blur(0); }
    }

    @keyframes ravajDropdownIn {
     from { opacity: 0; transform: translate3d(0, -8px, 0) scale(0.97); filter: blur(5px); }
     to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); filter: blur(0); }
    }

    @keyframes ravajSheetIn {
     from { opacity: 0; transform: translateX(22px); }
     to { opacity: 1; transform: translateX(0); }
    }

    .ravaj-animate-fade-in { animation: ravajFadeIn 220ms ease-out both; }
    .ravaj-animate-modal-in { animation: ravajModalIn 360ms cubic-bezier(0.16, 1, 0.3, 1) both; }
    .ravaj-animate-page-in { animation: ravajPageIn 380ms cubic-bezier(0.16, 1, 0.3, 1) both; }
    .ravaj-animate-dropdown-in { animation: ravajDropdownIn 240ms cubic-bezier(0.16, 1, 0.3, 1) both; transform-origin: top left; }
    .ravaj-animate-sheet-in { animation: ravajSheetIn 320ms cubic-bezier(0.16, 1, 0.3, 1) both; }


    .ravaj-sidebar-scroll {
     scrollbar-width: thin;
     scrollbar-color: rgba(124, 58, 237, 0.28) transparent;
     overscroll-behavior: contain;
    }

    .ravaj-sidebar-scroll::-webkit-scrollbar {
     width: 4px;
    }

    .ravaj-sidebar-scroll::-webkit-scrollbar-thumb {
     background: rgba(124, 58, 237, 0.22);
     border-radius: 999px;
    }

    @media (min-width: 768px) and (max-width: 1279px) {
     .ravaj-analytics-head {
      flex-direction: row !important;
      align-items: center !important;
      justify-content: space-between !important;
     }

     .ravaj-analytics-title {
      flex: 1 1 auto;
      min-width: 0;
      text-align: right;
     }

     .ravaj-analytics-filters {
      margin-right: auto !important;
      flex: 0 0 auto;
      flex-direction: column;
      align-items: flex-start;
      justify-content: flex-end;
     }
    }


    @media (min-width: 1024px) and (max-width: 1279px) {

     .ravaj-support-ticket-hero {
      padding-block: 18px !important;
     }

     .ravaj-support-ticket-hero h2 {
      max-width: 100%;
     }
     .ravaj-dashboard-hero-create {
      min-width: 158px;
      height: 48px;
      min-height: 48px;
      padding-inline: 16px;
      font-size: 12px;
      border-radius: 18px;
     }

     .ravaj-products-section {
      padding: 20px;
     }

     .ravaj-products-table {
      table-layout: fixed;
     }

     .ravaj-product-th {
      padding: 10px 7px !important;
      font-size: 11px !important;
      line-height: 1.4;
      white-space: nowrap;
     }

     .ravaj-product-td {
      padding: 10px 7px !important;
      vertical-align: middle;
     }

     .ravaj-product-icon {
      width: 40px !important;
      height: 40px !important;
      border-radius: 15px !important;
     }

     .ravaj-product-title {
      font-size: 13.5px;
      line-height: 1.4;
     }

     .ravaj-product-tagline {
      max-width: 128px;
      overflow: hidden;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      font-size: 10px;
      line-height: 1.7;
     }

     .ravaj-table-pill {
      padding: 5px 7px !important;
      font-size: 10px !important;
      line-height: 1.2;
      justify-content: center;
      text-align: center;
     }

     .ravaj-product-actions {
      justify-content: center;
      gap: 3px !important;
     }

     .ravaj-table-action {
      width: 30px !important;
      height: 30px !important;
      border-radius: 12px !important;
     }

     .ravaj-table-action svg {
      width: 15px;
      height: 15px;
     }

     .ravaj-analytics-head {
      align-items: flex-end !important;
     }

     .ravaj-analytics-title {
      max-width: 350px;
      transform: translateX(-10px);
     }

     .ravaj-analytics-filters {
      margin-right: auto;
      flex-direction: column;
      align-items: flex-start;
      justify-content: flex-end;
     }
    }



    @media (max-width: 767px) {
     .ravaj-analytics-head {
      align-items: stretch !important;
     }

     .ravaj-analytics-title {
      width: 100%;
     }

     .ravaj-analytics-filters {
      width: 100%;
      display: grid !important;
      grid-template-columns: 1fr;
      gap: 12px !important;
     }

     .ravaj-analytics-filters .ravaj-smart-dropdown,
     .ravaj-analytics-filters .ravaj-smart-dropdown > button,
     .ravaj-analytics-filters > span {
      width: 100% !important;
      min-width: 0 !important;
     }

     .ravaj-analytics-filters .ravaj-smart-dropdown > div {
      left: 0 !important;
      right: 0 !important;
      width: 100% !important;
     }
    }

    @media (prefers-reduced-motion: reduce) {
     .ravaj-animate-fade-in,
     .ravaj-animate-modal-in,
     .ravaj-animate-page-in,
     .ravaj-animate-dropdown-in,
     .ravaj-animate-sheet-in {
      animation: none !important;
     }
    }
   `}</style>
   <div className="pointer-events-none fixed inset-0 overflow-hidden">
    <div className="absolute right-1/4 top-0 h-96 w-96 rounded-full bg-violet-200/35 blur-3xl" />
    <div className="absolute left-0 top-1/3 h-96 w-96 rounded-full bg-purple-100/60 blur-3xl" />
   </div>

   {logoutOpen && <LogoutConfirmModal onClose={() => setLogoutOpen(false)} />}

   {mobileSidebarOpen && (
    <div className="ravaj-animate-fade-in fixed inset-0 z-50 lg:hidden">
     <button
      type="button"
      className="absolute inset-0 bg-transparent"
      onClick={() => setMobileSidebarOpen(false)}
      aria-label="بستن منو"
     />
     <aside className="ravaj-animate-sheet-in absolute bottom-0 right-0 top-0 flex h-full w-[88vw] max-w-[340px] p-4">
      <Sidebar
       activePage={activePage}
       onNavigate={handleNavigate}
       onClose={() => setMobileSidebarOpen(false)}
       onLogout={openLogoutModal}
      />
     </aside>
    </div>
   )}

   <div className="relative !pt-0 mx-auto flex max-w-[1760px] gap-4 p-3 sm:p-4 lg:gap-5 lg:p-5 xl:gap-6 xl:p-6">
    <aside className="sticky top-3 hidden h-[calc(100vh-19px)] w-[270px] shrink-0 xl:w-[286px] lg:block">
     <Sidebar activePage={activePage} onNavigate={handleNavigate} onLogout={openLogoutModal} />
    </aside>

    <div className="min-w-0 flex-1 space-y-6">
     <Header
      onOpenSidebar={() => setMobileSidebarOpen(true)}
      onCreateProduct={showCreateProduct}
      onOpenNotifications={() => handleNavigate("notifications")}
      onOpenSettings={() => handleNavigate("settings")}
      onLogout={openLogoutModal}
     />

     <div key={activePage} className="ravaj-animate-page-in min-w-0 space-y-6">
      {renderActiveContent()}
     </div>
    </div>
   </div>
  </main>
 );
}
