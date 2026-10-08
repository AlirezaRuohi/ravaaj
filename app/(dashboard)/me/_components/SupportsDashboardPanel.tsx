"use client";



import Link from "next/link";

import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";


import { emojiFor } from "@/lib/emoji-icon";

import { ArrowLeft, Box, Rocket, Heart, Plus, Target, Trash2, X, type LucideIcon } from "lucide-react";

import { ResilientImage } from "@/components/media/ResilientImage";
import { ModalPortal } from "@/components/dashboard/ModalPortal";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { fetchDashboardJson } from "@/lib/dashboard/client-request";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { CardGridSkeleton, DashboardCollectionToolbar, Paginator, usePaginated, usePersistentCollectionView, type DashboardCollectionView } from "./DashboardCollectionUi";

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
  { id: "all", label: "همه" },
  { id: "campaign", label: "همراهی‌ها" },
  { id: "product", label: "محصول‌ها" },
  { id: "need", label: "نیازها" },
] as const;

type SupportFilter = (typeof SUPPORT_FILTERS)[number]["id"];

function SupportsDashboardPanel() {
  const { data, loading, loadError, reload, removeInteraction } = useMyInteractions();
  const [filter, setFilter] = useState<SupportFilter>("all");
  const [query, setQuery] = useState("");
  const [view, setView] = usePersistentCollectionView("rawag-dashboard-supports-view");

  // فقط حمایت‌های دکمه‌ای؛ پرداخت‌های مالی در تب پرداخت‌ها و پیگیری همراهی می‌مانند.
  const counts: Record<SupportFilter, number> = {
    all: data.supported.length,
    campaign: data.supported.filter((item) => item.entityType === "campaign").length,
    product: data.supported.filter((item) => item.entityType === "product").length,
    need: data.supported.filter((item) => item.entityType === "need").length,
  };

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("fa-IR");
    return data.supported.filter((item) => {
      if (filter !== "all" && item.entityType !== filter) return false;
      if (!normalizedQuery) return true;
      return [item.title, item.subtitle ?? "", item.category ?? "", ENTITY_LABEL[item.entityType]]
        .some((value) => value.toLocaleLowerCase("fa-IR").includes(normalizedQuery));
    });
  }, [data.supported, filter, query]);

  return (
    <div className="dashboard-panel-enter space-y-5">
      <TabPageHeader
        eyebrow="پیگیری حمایت‌ها"
        title="حمایت‌های من"
        subtitle="محصول‌ها، نیازها و همراهی‌هایی که از آن‌ها حمایت کرده‌ای، یک‌جا قابل جست‌وجو و مدیریت هستند."
        icon={Heart}
      />
      <DashboardMetricCards
        items={[
          { label: "کل حمایت‌ها", value: toFa(counts.all), detail: "مورد حمایت‌شده", icon: Heart, tone: "rose" },
          { label: "همراهی‌ها", value: toFa(counts.campaign), detail: "حمایت‌شده", icon: Rocket, tone: "violet" },
          { label: "محصول‌ها", value: toFa(counts.product), detail: "حمایت‌شده", icon: Box, tone: "emerald" },
          { label: "نیازها", value: toFa(counts.need), detail: "حمایت‌شده", icon: Target, tone: "orange" },
        ]}
      />

      {loadError ? (
        <div className="dashboard-card flex flex-wrap items-center justify-between gap-3 border-rose-100 p-4">
          <p className="text-xs font-bold text-rose-700">{loadError}</p>
          <button type="button" onClick={() => void reload()} className="min-h-11 cursor-pointer rounded-xl bg-rose-50 px-4 text-xs font-black text-rose-700">تلاش دوباره</button>
        </div>
      ) : null}
      <SectionShell title="حمایت‌شده‌ها" subtitle="تب «همه» تمام موارد را بدون دسته‌بندی جداگانه نمایش می‌دهد." action="" icon={Heart}>
        <DashboardCollectionToolbar
          query={query}
          onQueryChange={setQuery}
          searchPlaceholder="جست‌وجو در حمایت‌ها…"
          tabs={SUPPORT_FILTERS.map((tab) => ({ value: tab.id, label: tab.label, count: counts[tab.id] }))}
          activeTab={filter}
          onTabChange={(tab) => setFilter(tab as SupportFilter)}
          view={view}
          onViewChange={setView}
          resultCount={filteredItems.length}
          resultLabel="حمایت"
        />
        <InteractionGrid
          key={`${filter}:${query}:${view}`}
          loading={loading}
          items={filteredItems}
          view={view}
          onDelete={(item) => removeInteraction("support", item)}
          empty={data.supported.length ? "موردی مطابق جست‌وجو یا تب انتخاب‌شده پیدا نشد." : "هنوز از چیزی حمایت نکرده‌ای."}
        />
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
  const [loadError, setLoadError] = useState("");

  const reload = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const payload = await fetchDashboardJson<Partial<MyInteractions>>("/api/me/interactions", {}, { dedupe: false });
      setData({
        saved: payload.saved ?? [], supported: payload.supported ?? [],
        following: payload.following ?? [], voted: payload.voted ?? [], reminders: payload.reminders ?? [],
      });
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "دریافت تعامل‌ها انجام نشد.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => scheduleEffectTask(() => { void reload(); }), [reload]);

  const removeInteraction = async (type: RemovableType, item: InteractionItem) => {
    try {
      const result = await fetchDashboardJson<{ ok: boolean; active: boolean }>(
        "/api/interactions",
        {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ entityType: item.entityType, slug: item.slug, type, desiredState: false }),
        },
        { requireOk: true },
      );
      if (!result.ok || result.active !== false) throw new Error("حذف تعامل از سمت سرور تأیید نشد.");
      const key = LIST_KEY[type];
      setData((current) => ({
        ...current,
        [key]: current[key].filter((entry) => !(entry.entityType === item.entityType && entry.slug === item.slug)),
      }));
      showDashboardToast({ type: "success", title: "حذف از فهرست انجام شد" });
    } catch (error) {
      showDashboardToast({ type: "error", title: "حذف انجام نشد", description: error instanceof Error ? error.message : "دوباره تلاش کن." });
      throw error;
    }
  };

  const removeReminder = async (launchKey: string) => {
    try {
      const result = await fetchDashboardJson<{ ok: boolean }>(
        "/api/launch-reminders?launchKey=" + encodeURIComponent(launchKey),
        { method: "DELETE" },
        { requireOk: true },
      );
      if (!result.ok) throw new Error("لغو یادآوری تأیید نشد.");
      setData((current) => ({ ...current, reminders: current.reminders.filter((item) => item.launchKey !== launchKey) }));
      showDashboardToast({ type: "success", title: "یادآوری حذف شد" });
    } catch (error) {
      showDashboardToast({ type: "error", title: "لغو یادآوری ناموفق بود", description: error instanceof Error ? error.message : "دوباره تلاش کن." });
      throw error;
    }
  };

  return { data, loading, loadError, reload, removeInteraction, removeReminder };
}

function ConfirmDeleteModal({ message, title = "حذف از داشبورد", confirmLabel = "حذف", onConfirm, onCancel, busy = false }: { message: string; title?: string; confirmLabel?: string; onConfirm: () => void; onCancel: () => void; busy?: boolean }) {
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
            <button type="button" onClick={onConfirm} disabled={busy} className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 text-sm font-black text-white shadow-lg shadow-rose-100 transition hover:-translate-y-0.5 hover:bg-rose-700">
              <Trash2 className="h-4 w-4" /> {confirmLabel}
            </button>
            <button type="button" onClick={onCancel} disabled={busy} className="inline-flex h-11 items-center justify-center rounded-2xl bg-slate-100 px-5 text-sm font-black text-slate-600 transition hover:bg-slate-200">انصراف</button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

function InteractionGrid({ items, empty, onDelete, view, loading = false }: { items: InteractionItem[]; empty: string; onDelete?: (item: InteractionItem) => Promise<void>; view: DashboardCollectionView; loading?: boolean }) {
  const [confirm, setConfirm] = useState<InteractionItem | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const keyOf = (i: InteractionItem) => `${i.entityType}:${i.slug}`;
  const perPage = view === "grid" ? 9 : 8;
  const { page, setPage, pageCount, pageItems, total } = usePaginated(items, perPage);

  // اسکلت بارگذاری هم‌شکلِ کارت‌های واقعی تا ارتفاع پایدار بماند و صفحه نپرد
  if (loading) {
    return view === "grid" ? <CardGridSkeleton count={6} /> : <CardGridSkeleton count={4} compact />;
  }

  if (items.length === 0) {
    return <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm font-bold text-slate-400">{empty}</p>;
  }

  const doDelete = async () => {
    if (!confirm || removing) return;
    const target = confirm;
    const k = keyOf(target);
    setRemoving(k);
    try {
      await onDelete?.(target);
      setConfirm(null);
    } catch {
      // The modal stays open so the failed operation remains retryable.
    } finally {
      setRemoving(null);
    }
  };

  return (
    <>
      <div className={view === "grid" ? "grid items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-3" : "space-y-3"}>
        {pageItems.map((item) => {
          const k = keyOf(item);
          return (
            <div key={k} className={cn("group relative transition-all duration-200 ease-out", view === "grid" && "h-full", removing === k && "opacity-75")}>
              <Link
                href={`${DETAIL_PREFIX[item.entityType]}${encodeURIComponent(item.slug)}`}
                className={cn("rounded-2xl border border-slate-100 bg-white p-4 text-right shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md", view === "grid" ? "flex h-full flex-col" : "grid min-w-0 gap-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center")}
              >
                <div className={cn("flex items-center gap-2", view === "grid" && "mb-2")}>
                  {item.cover ? (
                    <span className="h-9 w-9 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                      { }
                      <ResilientImage src={item.cover} alt="" className="h-full w-full object-cover" />
                    </span>
                  ) : (
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-50 text-lg" aria-hidden="true">{emojiFor(`${item.entityType}:${item.slug}`)}</span>
                  )}
                  <span className="inline-block rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-black text-violet-600">{ENTITY_LABEL[item.entityType]}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-sm font-black text-slate-900 group-hover:text-violet-700">{item.title}</p>
                  <p className={cn("mt-1 line-clamp-2 text-xs font-bold leading-6 text-slate-500", view === "grid" && "min-h-[3rem]")}>{item.subtitle || item.category || "رواج"}</p>
                </div>
                <span className={cn("text-[11px] font-black text-violet-600", view === "grid" ? "mt-auto pt-2" : "sm:justify-self-end")}>مشاهده ←</span>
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
        <ConfirmDeleteModal message={`«${confirm.title}» از این بخش داشبورد حذف شود؟`} onConfirm={() => { void doDelete(); }} onCancel={() => setConfirm(null)} busy={Boolean(removing)} />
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
