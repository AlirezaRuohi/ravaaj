"use client";




import { RuntimeImage } from "@/components/media/RuntimeImage";
import { CampaignOwnerOperations } from "@/components/hamrahi/CampaignOwnerOperations";
import { CampaignMediaManager, type CampaignMediaManagerItem } from "@/components/hamrahi/CampaignMediaManager";
import { QuestionsSection, RoadmapSection } from "@/components/hamrahi/CampaignCommunitySections";
import Link from "next/link";

import { type ReactNode, useEffect, useMemo, useState } from "react";


import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { campaignLifecycleLabel } from "@/lib/campaign-finance";

import {
  Activity,
  ArrowLeft,
  Bell,
  CalendarDays,
  CircleDollarSign,
  Rocket,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Gift,
  Heart,
  Image as ImageIcon,
  LayoutGrid,
  List,
  Pencil,
  MessageCircle,
  PackageCheck,
  Plus,
  Search,
  Send,
  Users,
  WalletCards,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";

import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { ModalPortal } from "@/components/dashboard/ModalPortal";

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

type CampaignDashboardReward = {
  id: string;
  title: string;
  description: string;
  kind: string;
  amount: number;
  capacity: number | null;
  reservedCount: number;
  claimedCount: number;
  sortOrder: number;
  deliveryEstimate: string;
  deliveryDaysAfterEnd: number | null;
  requiresShipping: boolean;
  perUserLimit: number | null;
  shippingCost: number;
  pickupInstructions: string;
};

type MyCampaign = {
  slug: string;
  title: string;
  subtitle: string;
  description?: string;
  category: string;
  gift: string;
  image: string;
  campaignType?: string;
  fundingModel?: string;
  refundPolicy?: string;
  durationDays: number;
  whyNow?: string;
  risks?: string;
  mediaCount: number;
  gallery?: CampaignMediaManagerItem[];
  rewardCount: number;
  rewards?: CampaignDashboardReward[];
  type: string;
  status: string;
  stage: string;
  targetAmount: number;
  currentAmount: number;
  supporterCount: number;
  orderCount?: number;
  lifecycleStatus?: string;
  fundStatus?: string;
  paymentEnabled?: boolean;
  endAt?: string | null;
  scheduledPublishAt?: string | null;
  createdAt: string;
};

const FUNDING_MODEL_LABELS: Record<string, string> = {
  "all-or-nothing": "همه یا هیچ",
  "keep-what-you-raise": "دریافت مبالغ جمع‌شده",
};

const FUND_STATUS_LABELS: Record<string, string> = {
  collecting: "در حال جمع‌آوری",
  settlement_pending: "در انتظار تسویه",
  settled: "تسویه‌شده",
  refunding: "در حال بازپرداخت",
  refunded: "بازپرداخت‌شده",
  closed: "بسته‌شده",
};

const REWARD_KIND_LABELS: Record<string, string> = {
  physical: "هدیه فیزیکی",
  digital: "هدیه دیجیتال",
  service: "خدمت",
  access: "دسترسی ویژه",
  donation: "همراهی بدون هدیه",
};

function CampaignDetailFact({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-violet-100 bg-white p-3.5 text-right shadow-sm">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
        <Icon className="h-4.5 w-4.5" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-black text-slate-400">{label}</p>
        <p className="mt-1 truncate text-xs font-black text-slate-800">{value}</p>
      </div>
    </div>
  );
}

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

function CampaignManageDetail({ item, onBack, onEdit, onDelete }: { item: MyCampaign; onBack: () => void; onEdit: () => void; onDelete: () => void }) {
  const [updates, setUpdates] = useState<{ id: string; title: string; body: string; timeAgo: string }[]>([]);
  const [upTitle, setUpTitle] = useState("");
  const [upBody, setUpBody] = useState("");
  const [posting, setPosting] = useState(false);
  const pct = item.targetAmount > 0 ? Math.min(100, Math.round((item.currentAmount / item.targetAmount) * 100)) : 0;
  const isLive = item.status === "published" || item.status === "approved";
  const createdFa = item.createdAt ? new Date(item.createdAt).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" }) : "—";
  const endFa = item.endAt ? new Date(item.endAt).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" }) : "تعیین نشده";
  const remainingAmount = Math.max(0, item.targetAmount - item.currentAmount);
  const lifecycle = campaignLifecycleLabel(item.lifecycleStatus);
  const fundingModel = item.fundingModel ? FUNDING_MODEL_LABELS[item.fundingModel] ?? item.fundingModel : "تعیین نشده";
  const fundStatus = item.fundStatus ? FUND_STATUS_LABELS[item.fundStatus] ?? item.fundStatus : "تعیین نشده";
  const scheduledPublishFa = item.scheduledPublishAt
    ? new Date(item.scheduledPublishAt).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" })
    : "زمان‌بندی نشده";
  const rewards = item.rewards ?? [];

  useEffect(() => {
    let active = true;
    fetch(`/api/hamrahi/${encodeURIComponent(item.slug)}/updates`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => { if (active) setUpdates(d.updates ?? []); })
      .catch(() => {});
    return () => { active = false; };
  }, [item.slug]);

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
          {item.image ? <RuntimeImage src={item.image} alt={item.title} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center bg-[radial-gradient(rgba(255,255,255,.18)_0.8px,transparent_1px)] bg-[length:6px_6px] text-white/35"><Rocket className="h-16 w-16" /></div>}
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
                <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-emerald-600 ring-1 ring-emerald-100"><PackageCheck className="h-5 w-5" /></span><div><p className="text-xs font-black text-emerald-800">تحویل سفارش‌ها</p><p className="mt-1 text-[11px] font-bold leading-5 text-emerald-700/75">هر پرداخت وضعیت، گیرنده و کد رهگیری مستقل دارد.</p></div></div>
                <button type="button" onClick={() => document.getElementById("campaign-orders-management")?.scrollIntoView({ behavior: "smooth", block: "start" })} className="mt-3 inline-flex h-10 w-full items-center justify-center rounded-2xl bg-emerald-600 px-3 text-[10px] font-black text-white">مدیریت {toFa(item.orderCount ?? 0)} سفارش</button>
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

      <nav aria-label="دسترسی سریع به بخش‌های مدیریت همراهی" className="dashboard-card flex flex-wrap items-center gap-2 p-3 sm:p-4">
        {[
          ["campaign-overview", "نمای کلی"],
          ["campaign-rewards", "هدیه‌ها"],
          ["campaign-orders-management", "سفارش‌ها"],
          ["campaign-media", "رسانه‌ها"],
          ["campaign-roadmap", "مسیر ساخت"],
          ["campaign-questions", "پرسش‌ها"],
          ["campaign-updates", "آپدیت‌ها"],
          ["campaign-discussions", "گفت‌وگوها"],
        ].map(([target, label]) => (
          <a key={target} href={`#${target}`} className="inline-flex h-9 items-center justify-center rounded-xl border border-violet-100 bg-white px-3 text-[10px] font-black text-slate-600 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700">
            {label}
          </a>
        ))}
      </nav>

      <section id="campaign-overview" className="dashboard-card scroll-mt-28 p-4 sm:p-5">
        <div className="mb-4 flex items-start gap-3 text-right">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Activity className="h-5 w-5" /></span>
          <div>
            <h2 className="text-lg font-black text-slate-950">نمای کلی همراهی</h2>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">وضعیت اجرایی، مالی و زمان‌بندی این همراهی در یک نگاه.</p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <CampaignDetailFact icon={Activity} label="چرخه همراهی" value={lifecycle} />
          <CampaignDetailFact icon={CircleDollarSign} label="مدل تأمین مالی" value={fundingModel} />
          <CampaignDetailFact icon={WalletCards} label="وضعیت وجوه" value={fundStatus} />
          <CampaignDetailFact icon={CalendarDays} label="پایان همراهی" value={endFa} />
          <CampaignDetailFact icon={PackageCheck} label="سفارش‌ها" value={`${toFa(item.orderCount ?? 0)} سفارش`} />
          <CampaignDetailFact icon={Gift} label="هدیه‌ها" value={`${toFa(item.rewardCount)} هدیه فعال`} />
          <CampaignDetailFact icon={ImageIcon} label="رسانه‌ها" value={`${toFa(item.mediaCount)} فایل`} />
          <CampaignDetailFact icon={WalletCards} label="مبلغ باقی‌مانده تا هدف" value={`${toFa(remainingAmount)} تومان`} />
          <CampaignDetailFact icon={CircleDollarSign} label="دریافت همراهی" value={item.paymentEnabled ? "فعال" : "غیرفعال"} />
          <CampaignDetailFact icon={CalendarDays} label="انتشار زمان‌بندی‌شده" value={scheduledPublishFa} />
        </div>
      </section>

      <div id="campaign-rewards" className="scroll-mt-28">
        <SectionShell title="هدیه‌های همراهی" subtitle="ترتیب نمایش، ظرفیت، انتخاب‌ها و شیوه تحویل هدیه‌های فعال." action="" icon={Gift}>
          {rewards.length ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {rewards.map((reward, index) => {
                const claimed = Math.max(reward.claimedCount, reward.reservedCount);
                const capacityLabel = reward.capacity
                  ? `${toFa(claimed)} از ${toFa(reward.capacity)} انتخاب`
                  : `${toFa(claimed)} انتخاب`;
                const deliveryLabel = reward.deliveryEstimate
                  || (reward.deliveryDaysAfterEnd ? `${toFa(reward.deliveryDaysAfterEnd)} روز پس از پایان` : "زمان تحویل تعیین نشده");
                const fulfillmentLabel = reward.requiresShipping
                  ? reward.shippingCost > 0
                    ? `ارسال پستی · ${toFa(reward.shippingCost)} تومان`
                    : "ارسال پستی رایگان"
                  : reward.pickupInstructions
                    ? "تحویل حضوری"
                    : "بدون نیاز به ارسال";

                return (
                  <article key={reward.id} className="rounded-3xl border border-violet-100 bg-gradient-to-b from-white to-violet-50/35 p-4 text-right shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-violet-700 px-2.5 py-1 text-[9px] font-black text-white">جایگاه {toFa(index + 1)}</span>
                          <span className="rounded-full bg-white px-2.5 py-1 text-[9px] font-black text-slate-500 ring-1 ring-violet-100">{REWARD_KIND_LABELS[reward.kind] ?? reward.kind}</span>
                        </div>
                        <h3 className="mt-3 line-clamp-2 text-sm font-black leading-6 text-slate-950">{reward.title}</h3>
                      </div>
                      <span className="shrink-0 rounded-2xl bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700">{toFa(reward.amount)} تومان</span>
                    </div>
                    {reward.description ? <p className="mt-2 line-clamp-2 text-[11px] font-bold leading-6 text-slate-500">{reward.description}</p> : null}
                    <div className="mt-4 grid grid-cols-2 gap-2 text-center">
                      <div className="rounded-2xl bg-white p-2.5 ring-1 ring-violet-100"><p className="text-xs font-black text-violet-700">{capacityLabel}</p><p className="mt-1 text-[9px] font-bold text-slate-400">ظرفیت و انتخاب</p></div>
                      <div className="rounded-2xl bg-white p-2.5 ring-1 ring-violet-100"><p className="truncate text-xs font-black text-slate-700">{reward.perUserLimit ? `${toFa(reward.perUserLimit)} عدد` : "بدون محدودیت"}</p><p className="mt-1 text-[9px] font-bold text-slate-400">سقف هر همراه</p></div>
                    </div>
                    <div className="mt-3 space-y-1.5 border-t border-violet-100 pt-3 text-[10px] font-bold leading-5 text-slate-500">
                      <p>{deliveryLabel}</p>
                      <p>{fulfillmentLabel}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-violet-200 bg-violet-50/40 px-4 py-6 text-center text-sm font-bold text-slate-500">برای این همراهی هنوز هدیه فعالی ثبت نشده است.</p>
          )}
        </SectionShell>
      </div>

      <CampaignOwnerOperations campaign={item} />
      <div id="campaign-media" className="scroll-mt-28"><CampaignMediaManager slug={item.slug} initialItems={item.gallery ?? []} /></div>
      <div id="campaign-roadmap" className="scroll-mt-28"><RoadmapSection slug={item.slug} isOwner /></div>
      <div id="campaign-questions" className="scroll-mt-28"><QuestionsSection slug={item.slug} isOwner fundingModel={item.fundingModel} refundPolicy={item.refundPolicy} /></div>

      {/* ثبتِ آپدیتِ مسیر ساخت (سازنده می‌نویسد، همراهان می‌بینند) */}
      <div id="campaign-updates" className="scroll-mt-28">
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
      </div>

      <div id="campaign-discussions" className="scroll-mt-28"><EntityDiscussionManager basePath={`/api/hamrahi/${encodeURIComponent(item.slug)}`} entityLabel="همراهی" /></div>
    </div>
  );
}

type CampaignCollectionView = "grid" | "list";
const CAMPAIGN_VIEW_STORAGE_KEY = "rawag:dashboard:campaign-view";

function CampaignsDashboardPanel() {
  const [campaigns, setCampaigns] = useState<MyCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmDel, setConfirmDel] = useState<MyCampaign | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [campaignView, setCampaignView] = useState<CampaignCollectionView>(() => {
    if (typeof window === "undefined") return "grid";
    return window.localStorage.getItem(CAMPAIGN_VIEW_STORAGE_KEY) === "list" ? "list" : "grid";
  });
  const [campaignQuery, setCampaignQuery] = useState("");
  const [campaignStatus, setCampaignStatus] = useState<"all" | "live" | "review">("all");

  // وقتی وضعیتِ هدیه از صفحهٔ مدیریت عوض می‌شود، فهرست و آیتمِ انتخاب‌شده را هم‌گام نگه می‌داریم.

  useEffect(() => {
    let active = true;
    fetch("/api/me/campaigns", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const nextCampaigns = (d.campaigns ?? []) as MyCampaign[];
        setCampaigns(nextCampaigns);
        const manageSlug = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("manage") : null;
        if (manageSlug && nextCampaigns.some((campaign) => campaign.slug === manageSlug)) {
          window.location.replace(`/me/hamrahi/${encodeURIComponent(manageSlug)}`);
          return;
        }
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
    setConfirmDel(null);
    setRemoving(slug);
    window.setTimeout(async () => {
      setCampaigns((items) => items.filter((item) => item.slug !== slug));
      setRemoving(null);
      try {
        const response = await fetch(`/api/campaigns/${encodeURIComponent(slug)}`, { method: "DELETE", credentials: "include" });
        const data = await response.json().catch(() => ({})) as { error?: string; message?: string };
        if (!response.ok) throw new Error(data.error || data.message || "حذف همراهی ناموفق بود.");
        showDashboardToast({ type: "success", title: "همراهی حذف شد" });
      } catch (deleteError) {
        setCampaigns(previousCampaigns);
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
  const campaignsPerPage = campaignView === "grid" ? 9 : 10;
  const { page, setPage, pageCount, pageItems, total } = usePaginated(filteredCampaigns, campaignsPerPage);

  function changeCampaignView(nextView: CampaignCollectionView) {
    setCampaignView(nextView);
    setPage(1);
    window.localStorage.setItem(CAMPAIGN_VIEW_STORAGE_KEY, nextView);
  }

  return (
    <div className="dashboard-panel-enter space-y-5">
      <>
      <TabPageHeader
        eyebrow="مدیریت همراهی‌ها"
        title="همراهی‌های ساخته‌شده"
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
            <div className="flex flex-wrap items-center gap-2">
              {([
                { value: "all", label: "همه", count: campaigns.length },
                { value: "live", label: "فعال", count: campaigns.filter((campaign) => campaign.status === "published" || campaign.status === "approved").length },
                { value: "review", label: "در حال بررسی", count: campaigns.filter((campaign) => campaign.status !== "published" && campaign.status !== "approved").length },
              ] as const).map((filter) => <button key={filter.value} type="button" onClick={() => { setCampaignStatus(filter.value); setPage(1); }} className={cn("inline-flex h-10 items-center gap-2 rounded-2xl px-3.5 text-[11px] font-black transition", campaignStatus === filter.value ? "bg-violet-700 text-white shadow-lg shadow-violet-100" : "bg-white text-slate-500 ring-1 ring-violet-100 hover:bg-violet-50 hover:text-violet-700")}>{filter.label}<span className={cn("rounded-full px-1.5 py-0.5 text-[9px]", campaignStatus === filter.value ? "bg-white/15" : "bg-slate-50")}>{toFa(filter.count)}</span></button>)}
              <span className="mx-1 hidden h-6 w-px bg-violet-100 sm:block" aria-hidden="true" />
              <div className="inline-flex rounded-2xl bg-white p-1 ring-1 ring-violet-100" aria-label="نوع نمایش همراهی‌ها">
                <button type="button" onClick={() => changeCampaignView("grid")} aria-pressed={campaignView === "grid"} aria-label="نمایش شبکه‌ای" className={cn("grid h-8 w-9 place-items-center rounded-xl transition", campaignView === "grid" ? "bg-violet-700 text-white shadow-sm" : "text-slate-400 hover:bg-violet-50 hover:text-violet-700")}><LayoutGrid className="h-4 w-4" /></button>
                <button type="button" onClick={() => changeCampaignView("list")} aria-pressed={campaignView === "list"} aria-label="نمایش خطی" className={cn("grid h-8 w-9 place-items-center rounded-xl transition", campaignView === "list" ? "bg-violet-700 text-white shadow-sm" : "text-slate-400 hover:bg-violet-50 hover:text-violet-700")}><List className="h-4 w-4" /></button>
              </div>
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
          {campaignView === "grid" ? (
            <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {pageItems.map((c) => {
                const pct = c.targetAmount > 0 ? Math.min(100, Math.round((c.currentAmount / c.targetAmount) * 100)) : 0;
                return (
                  <article key={c.slug} className={cn("group relative flex h-full flex-col overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-xl hover:shadow-violet-100/60", removing === c.slug && "scale-95 opacity-0")}>
                    <Link href={`/me/hamrahi/${encodeURIComponent(c.slug)}`} className="flex flex-1 flex-col text-right">
                      <div className="relative h-36 overflow-hidden bg-gradient-to-br from-violet-100 via-fuchsia-50 to-white">
                        {c.image ? <RuntimeImage src={c.image} alt={c.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" /> : <div className="grid h-full place-items-center bg-[radial-gradient(#ddd6fe_0.8px,transparent_1px)] bg-[length:5px_5px] text-violet-300"><Rocket className="h-10 w-10" /></div>}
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
                    </Link>
                    <div className="grid grid-cols-2 gap-px border-t border-slate-100 bg-slate-50 p-2"><Link href={`/me/hamrahi/${encodeURIComponent(c.slug)}`} className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl text-xs font-black text-violet-700 transition hover:bg-violet-100"><Pencil className="h-3.5 w-3.5" /> مدیریت</Link><button type="button" onClick={() => setConfirmDel(c)} className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl text-xs font-black text-rose-600 transition hover:bg-rose-100"><Trash2 className="h-3.5 w-3.5" /> حذف</button></div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              {pageItems.map((c) => {
                const pct = c.targetAmount > 0 ? Math.min(100, Math.round((c.currentAmount / c.targetAmount) * 100)) : 0;
                return (
                  <article key={c.slug} className={cn("group overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-sm transition hover:border-violet-200 hover:shadow-lg hover:shadow-violet-100/50", removing === c.slug && "scale-[.98] opacity-0")}>
                    <div className="grid min-w-0 gap-0 md:grid-cols-[190px_minmax(0,1fr)_170px]">
                      <Link href={`/me/hamrahi/${encodeURIComponent(c.slug)}`} className="relative block h-40 overflow-hidden bg-gradient-to-br from-violet-100 via-fuchsia-50 to-white md:h-full md:min-h-[156px]">
                        {c.image ? <RuntimeImage src={c.image} alt={c.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" /> : <div className="grid h-full place-items-center text-violet-300"><Rocket className="h-10 w-10" /></div>}
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/45 via-transparent to-transparent" />
                        <span className="absolute bottom-3 right-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-black text-violet-700">{c.category}</span>
                      </Link>
                      <Link href={`/me/hamrahi/${encodeURIComponent(c.slug)}`} className="min-w-0 p-4 text-right sm:p-5">
                        <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-black text-violet-700">{reviewStatusFa(c.status)}</span><span className="rounded-full bg-slate-50 px-2.5 py-1 text-[10px] font-black text-slate-500">{c.stage}</span></div>
                        <h3 className="mt-3 line-clamp-1 text-base font-black text-slate-950 transition group-hover:text-violet-700">{c.title}</h3>
                        <p className="mt-1 line-clamp-2 text-xs font-bold leading-6 text-slate-500">{c.subtitle}</p>
                        <div className="mt-4"><div className="mb-2 flex items-center justify-between text-[10px] font-black"><span className="text-violet-700">{toFa(c.currentAmount)} از {toFa(c.targetAmount)} تومان</span><span className="text-slate-400">{toFa(pct)}٪</span></div><div className="h-2 overflow-hidden rounded-full bg-violet-100"><div className="h-full rounded-full bg-gradient-to-l from-violet-600 to-fuchsia-500" style={{ width: `${pct}%` }} /></div></div>
                      </Link>
                      <div className="flex flex-col justify-center gap-2 border-t border-slate-100 bg-slate-50/70 p-3 md:border-r md:border-t-0">
                        <div className="grid grid-cols-2 gap-2 text-center md:grid-cols-1"><div className="rounded-2xl bg-white p-2.5 ring-1 ring-slate-100"><p className="text-sm font-black text-violet-700">{toFa(c.supporterCount)}</p><p className="mt-0.5 text-[9px] font-bold text-slate-400">همراه</p></div><div className="rounded-2xl bg-white p-2.5 ring-1 ring-slate-100"><p className="text-sm font-black text-emerald-600">{toFa(c.rewardCount)}</p><p className="mt-0.5 text-[9px] font-bold text-slate-400">هدیه</p></div></div>
                        <Link href={`/me/hamrahi/${encodeURIComponent(c.slug)}`} className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-3 text-[11px] font-black text-white transition hover:bg-violet-800"><Pencil className="h-3.5 w-3.5" /> مدیریت</Link>
                        <button type="button" onClick={() => setConfirmDel(c)} className="inline-flex h-9 items-center justify-center gap-2 rounded-2xl text-[10px] font-black text-rose-500 transition hover:bg-rose-50"><Trash2 className="h-3.5 w-3.5" /> حذف</button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          <Paginator page={page} pageCount={pageCount} onChange={setPage} total={total} perPage={campaignsPerPage} />
          </>
        )}
      </SectionShell>
      </>

      {confirmDel ? <ConfirmDeleteModal message={`همراهی «${confirmDel.title}» برای همیشه حذف شود؟`} onConfirm={doDelete} onCancel={() => setConfirmDel(null)} /> : null}
    </div>
  );
}

function toFa(n: number) {
  return n.toLocaleString("fa-IR");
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


export { CampaignsDashboardPanel, CampaignManageDetail };
export type { MyCampaign };
