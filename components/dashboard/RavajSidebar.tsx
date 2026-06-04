"use client";

import React from "react";
import {
  Bell,
  Box,
  HelpCircle,
  Home,
  LineChart,
  LogOut,
  MessageCircle,
  Rocket,
  Settings,
  Sparkles,
  X,
} from "lucide-react";

type SidebarMenuItem = {
  label: string;
  icon: React.ElementType;
  badge?: string;
};

type RavajSidebarProps = {
  activeLabel?: string;
  onClose?: () => void;
  onNavigate?: (label: string) => void;
  onLogout?: () => void;
  className?: string;
};

const mainItems: SidebarMenuItem[] = [
  { label: "داشبورد", icon: Home },
  { label: "محصولات من", icon: Box },
  { label: "لانچ‌های من", icon: Rocket },
  { label: "تحلیل عملکرد", icon: LineChart },
  { label: "بازخوردها و کامنت‌ها", icon: MessageCircle, badge: "۱۲" },
  { label: "اعلان‌ها", icon: Bell, badge: "۵" },
];

const footerItems: SidebarMenuItem[] = [
  { label: "تنظیمات", icon: Settings },
  { label: "پشتیبانی", icon: HelpCircle },
  { label: "خروج از حساب", icon: LogOut },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function Logo() {
  return (
    <div className="flex items-center gap-3 px-1">
      <div className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-[20px] bg-violet-600 text-white shadow-[0_14px_34px_rgba(124,58,237,0.22)]">
        <Sparkles size={26} />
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
          : "bg-violet-100/70 text-violet-600 group-hover:bg-violet-100",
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
  item: SidebarMenuItem;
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
          : "border border-transparent text-slate-500 before:bg-transparent hover:-translate-x-1 hover:border-violet-100 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_10px_26px_rgba(124,58,237,0.08)] hover:before:bg-violet-400",
      )}
    >
      <span className="flex min-w-0 items-center gap-3">
        <span
          className={cn(
            "grid h-10 w-10 shrink-0 place-items-center rounded-[15px] transition-all duration-300 ease-out",
            active
              ? "bg-white text-violet-700 shadow-sm"
              : "bg-slate-50 text-slate-500 group-hover:scale-105 group-hover:bg-white group-hover:text-violet-700",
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
  onClick,
}: {
  item: SidebarMenuItem;
  onClick?: () => void;
}) {
  const Icon = item.icon;
  const isLogout = item.label === "خروج از حساب";

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group relative flex h-[52px] w-full items-center gap-3 overflow-hidden rounded-[18px] border border-transparent px-3.5 text-right text-[15px] font-black transition-all duration-300 ease-out",
        "before:absolute before:inset-y-3 before:right-0 before:w-1 before:rounded-full before:bg-transparent before:transition-all before:duration-300",
        isLogout
          ? "text-rose-500 hover:-translate-x-1 hover:border-rose-100 hover:bg-rose-50 hover:shadow-[0_10px_26px_rgba(244,63,94,0.08)] hover:before:bg-rose-500"
          : "text-slate-500 hover:-translate-x-1 hover:border-violet-100 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_10px_26px_rgba(124,58,237,0.08)] hover:before:bg-violet-400",
      )}
    >
      <span
        className={cn(
          "grid h-10 w-10 shrink-0 place-items-center rounded-[15px] transition-all duration-300 ease-out group-hover:scale-105",
          isLogout
            ? "bg-rose-50 text-rose-500 group-hover:bg-white"
            : "bg-slate-50 text-slate-500 group-hover:bg-white group-hover:text-violet-700",
        )}
      >
        <Icon size={21} strokeWidth={2.35} />
      </span>

      <span className="truncate leading-none">{item.label}</span>
    </button>
  );
}

export default function RavajSidebar({
  activeLabel = "داشبورد",
  onClose,
  onNavigate,
  onLogout,
  className,
}: RavajSidebarProps) {
  return (
    <aside
      dir="rtl"
      className={cn(
        "flex h-full min-h-0 w-full flex-col overflow-hidden rounded-[30px] border border-violet-100/80 bg-white/95 shadow-[0_24px_80px_rgba(76,29,149,0.10)] backdrop-blur-xl",
        className,
      )}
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

      <div className="flex min-h-0 flex-1 flex-col px-4 pb-4">
        <nav className="space-y-2">
          {mainItems.map((item) => (
            <SidebarMainButton
              key={item.label}
              item={item}
              active={activeLabel === item.label}
              onClick={() => onNavigate?.(item.label)}
            />
          ))}
        </nav>

        <div className="my-3 h-px shrink-0 bg-violet-100/80" />

        <nav className="mt-auto space-y-2">
          {footerItems.map((item) => (
            <SidebarFooterButton
              key={item.label}
              item={item}
              onClick={
                item.label === "خروج از حساب"
                  ? onLogout
                  : () => onNavigate?.(item.label)
              }
            />
          ))}
        </nav>
      </div>
    </aside>
  );
}
