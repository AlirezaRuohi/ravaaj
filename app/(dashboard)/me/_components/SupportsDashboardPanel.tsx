"use client";



import Link from "next/link";

import { type MouseEvent as ReactMouseEvent, type ReactNode, type SyntheticEvent, useEffect, useMemo, useRef, useState } from "react";

import { createPortal } from "react-dom";

import { emojiFor } from "@/lib/emoji-icon";

import {
  ArrowLeft,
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

import { ResilientImage } from "@/components/media/ResilientImage";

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

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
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
                      <ResilientImage src={item.cover} alt="" className="h-full w-full object-cover" />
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


export { SupportsDashboardPanel };
