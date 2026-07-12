"use client";



import Link from "next/link";

import { type MouseEvent as ReactMouseEvent, type ReactNode, type SyntheticEvent, useEffect, useMemo, useRef, useState } from "react";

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

type TrackedCampaignPayment = { orderCode: string; title: string; amount: number; status: string; success: boolean; createdAt: string; fulfillmentStatus: string; trackingCode?: string | null; rewardTitle?: string | null };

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

function giftDeliveryDisplay(status: string): { label: string; cls: string; done: boolean } {
  const labels: Record<string, string> = { pending_preparation: "در انتظار آماده‌سازی", ready_to_ship: "آماده ارسال", shipped: "ارسال‌شده", delivered: "تحویل‌شده", returned: "برگشتی", canceled: "لغوشده", digital_ready: "فایل آماده", digital_delivered: "دیجیتال تحویل‌شده", service_scheduled: "خدمت زمان‌بندی‌شده", service_completed: "خدمت انجام‌شده" };
  const done = ["delivered", "digital_delivered", "service_completed"].includes(status);
  return { label: labels[status] ?? "در انتظار آماده‌سازی", cls: done ? "bg-emerald-50 text-emerald-600" : status === "canceled" || status === "returned" ? "bg-rose-50 text-rose-600" : "bg-sky-50 text-sky-600", done };
}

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
                      const gd = giftDeliveryDisplay(p.fulfillmentStatus);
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
                    {p.trackingCode ? <span className="text-[10.5px] font-black text-sky-600">رهگیری: {p.trackingCode}</span> : null}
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

function faDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString("fa-IR", { year: "numeric", month: "long", day: "numeric" });
  } catch {
    return "";
  }
}

function toFa(n: number) {
  return n.toLocaleString("fa-IR");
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


export { CampaignTrackingDashboardPanel };
