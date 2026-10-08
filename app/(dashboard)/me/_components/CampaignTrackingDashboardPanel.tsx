"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bell,
  Gift,
  PackageCheck,
  Rocket,
  WalletCards,
  type LucideIcon,
} from "lucide-react";

import { RuntimeImage } from "@/components/media/RuntimeImage";
import type { TrackedCampaign, TrackedCampaignPayment } from "@/lib/campaign-tracking-types";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { DashboardCollectionToolbar, Paginator, usePaginated, usePersistentCollectionView, type DashboardCollectionView } from "./DashboardCollectionUi";

type Tone = "violet" | "emerald" | "sky" | "orange" | "rose" | "slate";
type CampaignTrackingTab = "all" | "supported" | "following" | "delivery";

const toneClasses: Record<Tone, { soft: string; text: string; dot: string }> = {
  violet: { soft: "bg-violet-50", text: "text-violet-700", dot: "bg-violet-600" },
  emerald: { soft: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500" },
  sky: { soft: "bg-sky-50", text: "text-sky-700", dot: "bg-sky-500" },
  orange: { soft: "bg-orange-50", text: "text-orange-700", dot: "bg-orange-500" },
  rose: { soft: "bg-rose-50", text: "text-rose-700", dot: "bg-rose-500" },
  slate: { soft: "bg-slate-50", text: "text-slate-700", dot: "bg-slate-400" },
};

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function toFa(value: number) {
  return value.toLocaleString("fa-IR");
}

function faDate(value: string | null) {
  if (!value) return "";
  try {
    return new Date(value).toLocaleDateString("fa-IR", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

function deliveryDisplay(payment: TrackedCampaignPayment | null) {
  if (!payment) return { label: "بدون هدیه", className: "bg-slate-100 text-slate-500" };
  const labels: Record<string, string> = {
    pending_preparation: "در انتظار آماده‌سازی",
    ready_to_ship: "آماده ارسال",
    shipped: "ارسال‌شده",
    delivered: "تحویل‌شده",
    returned: "برگشتی",
    canceled: "لغوشده",
    digital_ready: "فایل آماده",
    digital_delivered: "دیجیتال تحویل‌شده",
    service_scheduled: "خدمت زمان‌بندی‌شده",
    service_completed: "خدمت انجام‌شده",
    ready_for_pickup: "آماده دریافت حضوری",
    picked_up: "تحویل حضوری انجام شد",
    no_fulfillment_required: "بدون نیاز به تحویل",
  };
  const complete = [
    "delivered",
    "digital_delivered",
    "service_completed",
    "picked_up",
    "no_fulfillment_required",
  ].includes(payment.fulfillmentStatus);
  const failed = ["returned", "canceled"].includes(payment.fulfillmentStatus);
  return {
    label: labels[payment.fulfillmentStatus] ?? "در انتظار آماده‌سازی",
    className: complete
      ? "bg-emerald-50 text-emerald-700"
      : failed
        ? "bg-rose-50 text-rose-700"
        : "bg-sky-50 text-sky-700",
  };
}

function latestSuccessfulPayment(campaign: TrackedCampaign) {
  return campaign.myPayments.find((payment) => payment.success) ?? null;
}

function readTrackingReturnState(): {
  tab: CampaignTrackingTab;
  query: string;
  view: DashboardCollectionView | null;
  page: number;
} {
  if (typeof window === "undefined") {
    return { tab: "all" as CampaignTrackingTab, query: "", view: null as DashboardCollectionView | null, page: 1 };
  }
  const params = new URLSearchParams(window.location.search);
  const requestedTab = params.get("trackingTab");
  const tab: CampaignTrackingTab = requestedTab === "supported" || requestedTab === "following" || requestedTab === "delivery"
    ? requestedTab
    : "all";
  const requestedView = params.get("trackingView");
  const view = requestedView === "grid" || requestedView === "list" ? requestedView : null;
  const requestedPage = Number(params.get("trackingPage"));
  return {
    tab,
    query: params.get("trackingQuery") ?? "",
    view,
    page: Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1,
  };
}

function buildTrackingReturnHref({
  tab,
  query,
  view,
  page,
}: {
  tab: CampaignTrackingTab;
  query: string;
  view: DashboardCollectionView;
  page: number;
}) {
  const params = new URLSearchParams({
    view: "campaign-tracking",
    trackingTab: tab,
    trackingView: view,
    trackingPage: String(page),
  });
  if (query.trim()) params.set("trackingQuery", query.trim());
  return `/me?${params.toString()}`;
}

function detailHrefWithReturn(detailHref: string, returnHref: string) {
  return `${detailHref}?returnTo=${encodeURIComponent(returnHref)}`;
}

function TabPageHeader() {
  return (
    <section className="dashboard-card dashboard-panel-enter overflow-hidden p-4 sm:p-5 xl:p-6">
      <div className="min-w-0 text-right">
        <span className="mb-3 inline-flex max-w-full items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700">
          <Gift className="h-4 w-4 shrink-0" />
          همراهی و هدیه
        </span>
        <h1 className="break-words text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">همراهی‌های حمایت‌شده</h1>
        <p className="mt-2 max-w-3xl break-words text-sm font-bold leading-7 text-slate-500">
          همراهی‌هایی که از آن‌ها حمایت کرده‌ای، همراه با مبلغ حمایت، پیشرفت، هدیه و وضعیت تحویل.
        </p>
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

function CampaignProgress({ campaign, compact = false }: { campaign: TrackedCampaign; compact?: boolean }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3 text-[10px] font-black">
        <span className="text-violet-700">{toFa(campaign.collected)} از {toFa(campaign.goal)} تومان</span>
        <span className="text-slate-500">{toFa(campaign.progress)}٪</span>
      </div>
      <div className={cn("w-full overflow-hidden rounded-full bg-violet-100", compact ? "h-2" : "h-2.5")}>
        <div
          className="h-full rounded-full bg-gradient-to-l from-violet-700 to-fuchsia-500 transition-[width] duration-700"
          style={{ width: `${Math.max(campaign.progress > 0 ? 3 : 0, campaign.progress)}%` }}
        />
      </div>
    </div>
  );
}

function CampaignGridCard({ campaign, detailHref }: { campaign: TrackedCampaign; detailHref: string }) {
  const payment = latestSuccessfulPayment(campaign);
  const delivery = deliveryDisplay(payment);
  return (
    <article className="group dashboard-card relative flex h-full min-w-0 flex-col overflow-hidden transition duration-200 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_22px_55px_rgba(109,40,217,0.12)]">
      <Link
        href={detailHref}
        aria-label={`مشاهده جزئیات حمایت از ${campaign.title}`}
        className="absolute inset-0 z-10 rounded-[inherit] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
      />
      <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-violet-100 via-white to-fuchsia-50">
        {campaign.image ? (
          <RuntimeImage src={campaign.image} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
        ) : (
          <span className="grid h-full w-full place-items-center text-violet-700"><Rocket className="h-12 w-12" /></span>
        )}
        <span className="absolute right-3 top-3 rounded-full bg-white/92 px-2.5 py-1 text-[10px] font-black text-violet-700 shadow-sm backdrop-blur">{campaign.statusLabel}</span>
      </div>
      <div className="flex flex-1 flex-col p-4 text-right">
        <div className="min-w-0">
          <h2 className="line-clamp-2 text-base font-black leading-7 text-slate-950 transition group-hover:text-violet-700">{campaign.title}</h2>
          <p className="mt-1 line-clamp-1 text-[11px] font-bold text-slate-400">{campaign.maker} · {campaign.makerRole}</p>
          {campaign.summary ? <p className="mt-2 line-clamp-2 min-h-12 text-[11px] font-semibold leading-6 text-slate-500">{campaign.summary}</p> : <div className="min-h-12" />}
        </div>
        <div className="mt-4 rounded-2xl border border-violet-100 bg-violet-50/45 p-3">
          <CampaignProgress campaign={campaign} compact />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-slate-50 p-3">
            <p className="text-[9px] font-bold text-slate-400">حمایت من</p>
            <p className="mt-1 text-xs font-black text-emerald-700">{toFa(campaign.myContribution)} تومان</p>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3">
            <p className="text-[9px] font-bold text-slate-400">هدیه</p>
            <p className="mt-1 truncate text-xs font-black text-slate-700">{payment?.rewardTitle ?? "بدون هدیه"}</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-violet-50 pt-3">
          <span className={cn("rounded-full px-2.5 py-1 text-[9px] font-black", delivery.className)}>{delivery.label}</span>
          <Link
            href={detailHref}
            className="relative z-20 inline-flex items-center gap-1 rounded-xl px-2 py-1 text-[10px] font-black text-violet-700 transition hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
          >
            جزئیات حمایت
            <ArrowLeft className="h-3.5 w-3.5 transition group-hover:-translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function CampaignListCard({ campaign, detailHref }: { campaign: TrackedCampaign; detailHref: string }) {
  const payment = latestSuccessfulPayment(campaign);
  const delivery = deliveryDisplay(payment);
  return (
    <article className="group dashboard-card relative grid min-w-0 gap-4 overflow-hidden p-3 transition duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_18px_45px_rgba(109,40,217,0.1)] sm:grid-cols-[150px_minmax(0,1fr)_auto] sm:items-center sm:p-4">
      <Link
        href={detailHref}
        aria-label={`مشاهده جزئیات حمایت از ${campaign.title}`}
        className="absolute inset-0 z-10 rounded-[inherit] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
      />
      <div className="aspect-[16/10] overflow-hidden rounded-2xl bg-gradient-to-br from-violet-100 via-white to-fuchsia-50 sm:aspect-[4/3]">
        {campaign.image ? (
          <RuntimeImage src={campaign.image} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
        ) : (
          <span className="grid h-full w-full place-items-center text-violet-700"><Rocket className="h-9 w-9" /></span>
        )}
      </div>
      <div className="min-w-0 text-right">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[9px] font-black text-violet-700">{campaign.statusLabel}</span>
          <span className={cn("rounded-full px-2.5 py-1 text-[9px] font-black", delivery.className)}>{delivery.label}</span>
        </div>
        <h2 className="mt-2 line-clamp-1 text-base font-black text-slate-950 transition group-hover:text-violet-700">{campaign.title}</h2>
        <p className="mt-1 line-clamp-1 text-[11px] font-bold text-slate-400">{campaign.maker} · {campaign.makerRole}</p>
        <div className="mt-3 max-w-2xl"><CampaignProgress campaign={campaign} compact /></div>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[10px] font-black text-slate-500">
          <span>حمایت من: <b className="text-emerald-700">{toFa(campaign.myContribution)} تومان</b></span>
          <span>هدیه: <b className="text-slate-700">{payment?.rewardTitle ?? "بدون هدیه"}</b></span>
          <span>آخرین فعالیت: <b className="text-slate-700">{faDate(campaign.lastActivityAt) || "—"}</b></span>
        </div>
      </div>
      <Link
        href={detailHref}
        className="relative z-20 hidden h-11 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-[11px] font-black text-white transition hover:bg-violet-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 sm:inline-flex"
      >
        مشاهده جزئیات
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      </Link>
    </article>
  );
}

function LoadingCards({ view }: { view: DashboardCollectionView }) {
  return (
    <div className={view === "grid" ? "grid gap-4 md:grid-cols-2 xl:grid-cols-3" : "space-y-3"}>
      {Array.from({ length: view === "grid" ? 3 : 2 }).map((_, index) => (
        <div key={index} className={cn("dashboard-card animate-pulse bg-slate-100", view === "grid" ? "h-[420px]" : "h-44")} />
      ))}
    </div>
  );
}

function campaignHasDeliveryInProgress(campaign: TrackedCampaign) {
  const payment = latestSuccessfulPayment(campaign);
  if (!payment?.rewardTitle) return false;
  return !["delivered", "digital_delivered", "service_completed", "picked_up", "no_fulfillment_required", "canceled", "returned"].includes(payment.fulfillmentStatus);
}

function CampaignTrackingDashboardPanel() {
  const returnStateRef = useRef<ReturnType<typeof readTrackingReturnState> | null>(null);
  const [campaigns, setCampaigns] = useState<TrackedCampaign[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [reloadVersion, setReloadVersion] = useState(0);
  const [query, setQuery] = useState("");
  const [activeTab, setActiveTab] = useState<CampaignTrackingTab>("all");
  const [view, setView] = usePersistentCollectionView("rawag-supported-campaign-layout");
  const restoredPageRef = useRef(false);

  useEffect(() => {
    const returnState = readTrackingReturnState();
    returnStateRef.current = returnState;
    return scheduleEffectTask(() => {
      setQuery(returnState.query);
      setActiveTab(returnState.tab);
      if (returnState.view && returnState.view !== view) setView(returnState.view);
    });
  }, []);

  useEffect(() => {
    let active = true;
    const initialize = () => { setCampaigns(null); setLoadError(""); };
    const cancel = scheduleEffectTask(initialize);
    fetch("/api/me/campaign-tracking", { credentials: "include" })
      .then(async (response) => {
        const body = await response.json().catch(() => ({})) as { campaigns?: TrackedCampaign[]; message?: string; error?: string; ok?: boolean };
        if (!response.ok || body.ok === false) throw new Error(body.message || body.error || "دریافت همراهی‌های پیگیری‌شده ناموفق بود.");
        if (active) setCampaigns(Array.isArray(body.campaigns) ? body.campaigns : []);
      })
      .catch((cause) => { if (active) setLoadError(cause instanceof Error ? cause.message : "دریافت پیگیری‌ها ناموفق بود."); });
    return () => { active = false; cancel(); };
  }, [reloadVersion]);

  const list = campaigns ?? [];
  const loading = campaigns === null && !loadError;
  const totalContribution = useMemo(
    () => list.reduce((sum, campaign) => sum + campaign.myContribution, 0),
    [list],
  );
  const giftsInDelivery = useMemo(
    () => list.filter(campaignHasDeliveryInProgress).length,
    [list],
  );
  const filteredCampaigns = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("fa-IR");
    return list.filter((campaign) => {
      if (activeTab === "supported" && !campaign.supported) return false;
      if (activeTab === "following" && !campaign.following) return false;
      if (activeTab === "delivery" && !campaignHasDeliveryInProgress(campaign)) return false;
      if (!normalizedQuery) return true;
      const payment = latestSuccessfulPayment(campaign);
      return [
        campaign.title,
        campaign.summary ?? "",
        campaign.maker,
        campaign.makerRole,
        campaign.stage,
        campaign.statusLabel,
        campaign.gift ?? "",
        payment?.rewardTitle ?? "",
      ].some((value) => value.toLocaleLowerCase("fa-IR").includes(normalizedQuery));
    });
  }, [activeTab, list, query]);
  const perPage = view === "grid" ? 9 : 8;
  const collection = usePaginated(filteredCampaigns, perPage);
  const returnHref = useMemo(() => buildTrackingReturnHref({
    tab: activeTab,
    query,
    view,
    page: collection.page,
  }), [activeTab, collection.page, query, view]);

  useEffect(() => {
    if (campaigns === null || restoredPageRef.current) return;
    restoredPageRef.current = true;
    const requestedPage = returnStateRef.current?.page ?? 1;
    if (requestedPage <= 1) return;
    return scheduleEffectTask(() => collection.setPage(requestedPage));
  }, [campaigns]);

  function changeTab(nextTab: string) {
    setActiveTab(nextTab as CampaignTrackingTab);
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
      <TabPageHeader />
      {loadError ? <div role="alert" className="dashboard-card rounded-2xl border border-rose-100 bg-rose-50 p-5 text-center"><p className="text-sm font-black text-rose-700">{loadError}</p><button type="button" onClick={() => setReloadVersion((v) => v + 1)} className="mt-3 min-h-11 rounded-xl bg-white px-4 text-xs font-black text-rose-700">تلاش دوباره</button></div> : null}
      {!loadError ? <>
      <DashboardMetricCards
        items={[
          { label: "همراهی در پیگیری", value: toFa(list.length), detail: "همه موارد پیگیری‌شده", icon: Rocket, tone: "violet" },
          { label: "مجموع حمایت من", value: toFa(totalContribution), detail: "تومان بدون هزینه ارسال", icon: WalletCards, tone: "emerald" },
          { label: "هدیه در مسیر", value: toFa(giftsInDelivery), detail: "در انتظار آماده‌سازی یا تحویل", icon: PackageCheck, tone: "sky" },
          { label: "آپدیت سازندگان", value: toFa(list.reduce((sum, campaign) => sum + campaign.updates.length, 0)), detail: "گزارش منتشرشده", icon: Bell, tone: "orange" },
        ]}
      />

      <SectionShell title="پیگیری‌های همراهی" subtitle="تب «همه» تمام همراهی‌ها را یک‌جا و بدون گروه‌بندی نمایش می‌دهد." icon={Rocket}>
        <DashboardCollectionToolbar
          query={query}
          onQueryChange={changeQuery}
          searchPlaceholder="جست‌وجو در عنوان، سازنده، هدیه یا وضعیت همراهی…"
          tabs={[
            { value: "all", label: "همه", count: list.length },
            { value: "supported", label: "حمایت‌شده", count: list.filter((campaign) => campaign.supported).length },
            { value: "following", label: "دنبال‌شده", count: list.filter((campaign) => campaign.following).length },
            { value: "delivery", label: "هدیه در مسیر", count: giftsInDelivery },
          ]}
          activeTab={activeTab}
          onTabChange={changeTab}
          view={view}
          onViewChange={changeView}
          resultCount={filteredCampaigns.length}
          resultLabel="همراهی"
        />

        {loading ? (
          <LoadingCards view={view} />
        ) : list.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-violet-200 bg-violet-50/35 px-4 py-10 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-white text-violet-700 ring-1 ring-violet-100"><Gift className="h-6 w-6" /></span>
            <p className="mt-4 text-sm font-black text-slate-700">هنوز همراهی‌ای برای پیگیری نداری.</p>
            <Link href="/hamrahi" className="mt-4 inline-flex h-11 items-center gap-2 rounded-2xl bg-violet-700 px-5 text-xs font-black text-white transition hover:bg-violet-800">کشف همراهی‌ها <ArrowLeft className="h-4 w-4" /></Link>
          </div>
        ) : filteredCampaigns.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-violet-200 bg-violet-50/35 px-4 py-10 text-center">
            <p className="text-sm font-black text-slate-700">همراهی‌ای مطابق جست‌وجو یا تب انتخاب‌شده پیدا نشد.</p>
            <button type="button" onClick={() => { setQuery(""); setActiveTab("all"); collection.setPage(1); }} className="mt-3 text-xs font-black text-violet-700 hover:underline">پاک کردن فیلترها</button>
          </div>
        ) : (
          <>
            {view === "grid" ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {collection.pageItems.map((campaign) => <CampaignGridCard key={campaign.slug} campaign={campaign} detailHref={detailHrefWithReturn(campaign.detailHref, returnHref)} />)}
              </div>
            ) : (
              <div className="space-y-3">
                {collection.pageItems.map((campaign) => <CampaignListCard key={campaign.slug} campaign={campaign} detailHref={detailHrefWithReturn(campaign.detailHref, returnHref)} />)}
              </div>
            )}
            <Paginator page={collection.page} pageCount={collection.pageCount} onChange={collection.setPage} total={collection.total} perPage={perPage} />
          </>
        )}
      </SectionShell>
      </> : null}
    </div>
  );
}

function SectionShell({
  title,
  subtitle,
  icon: Icon,
  children,
}: {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section className="dashboard-card p-4 sm:p-5">
      <div className="mb-4 flex items-start gap-3 text-right">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><Icon className="h-5 w-5" /></span>
        <div>
          <h2 className="text-lg font-black text-slate-950">{title}</h2>
          {subtitle ? <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{subtitle}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

export { CampaignTrackingDashboardPanel };
