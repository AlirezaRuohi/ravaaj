"use client";

import {
  Activity,
  Bell,
  BellRing,
  ChevronLeft,
  CreditCard,
  Heart,
  Inbox,
  Layers3,
  LifeBuoy,
  List,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { Paginator } from "./DashboardCollectionUi";

type ActivityItem = {
  kind: string;
  title: string;
  detail: string;
  href: string | null;
  orderCode?: string | null;
  createdAt: string;
};

type OverviewMetrics = {
  paymentsCount: number;
  discussions: number;
  replies: number;
  unreadNotifications: number;
  todayCount: number;
};

type OverviewPayload = {
  loggedIn?: boolean;
  message?: string;
  error?: string;
  metrics?: Partial<OverviewMetrics>;
  activity?: ActivityItem[];
};

type ActivityFilter = "all" | "payment" | "conversation" | "notification" | "other";

const EMPTY_METRICS: OverviewMetrics = {
  paymentsCount: 0,
  discussions: 0,
  replies: 0,
  unreadNotifications: 0,
  todayCount: 0,
};

const FILTERS: Array<{
  id: ActivityFilter;
  label: string;
  icon: LucideIcon;
}> = [
  { id: "all", label: "همه", icon: List },
  { id: "payment", label: "پرداخت‌ها", icon: WalletCards },
  { id: "conversation", label: "گفت‌وگوها", icon: MessageCircle },
  { id: "notification", label: "اعلان‌ها", icon: BellRing },
  { id: "other", label: "سایر", icon: Layers3 },
];

const ACTIVITY_PAGE_SIZE = 6;

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function toFa(value: number) {
  return value.toLocaleString("fa-IR");
}

function normalizeSearch(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("fa-IR")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\s+/g, " ");
}

function faDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("fa-IR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function activityGroup(kind: string): ActivityFilter {
  if (kind === "payment") return "payment";
  if (kind === "discussion" || kind === "reply") return "conversation";
  if (kind === "notification") return "notification";
  return "other";
}

function activityVisual(kind: string): {
  icon: LucideIcon;
  soft: string;
  text: string;
  label: string;
} {
  if (kind === "payment") {
    return { icon: CreditCard, soft: "bg-emerald-50", text: "text-emerald-700", label: "پرداخت" };
  }
  if (kind === "discussion" || kind === "reply") {
    return { icon: MessageCircle, soft: "bg-violet-50", text: "text-violet-700", label: "گفت‌وگو" };
  }
  if (kind === "notification") {
    return { icon: Bell, soft: "bg-sky-50", text: "text-sky-700", label: "اعلان" };
  }
  if (kind === "support") {
    return { icon: LifeBuoy, soft: "bg-orange-50", text: "text-orange-700", label: "پشتیبانی" };
  }
  if (kind === "account") {
    return { icon: ShieldCheck, soft: "bg-indigo-50", text: "text-indigo-700", label: "حساب" };
  }
  return { icon: Heart, soft: "bg-rose-50", text: "text-rose-700", label: "تعامل" };
}

export default function RecentAccountActivityPanel() {
  const [metrics, setMetrics] = useState<OverviewMetrics>(EMPTY_METRICS);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ActivityFilter>("all");
  const [page, setPage] = useState(1);
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    let active = true;
    const cancel = scheduleEffectTask(() => {
      setLoading(true);
      setError("");
      fetch("/api/me/overview", {
        credentials: "include",
        cache: "no-store",
      })
        .then(async (response) => {
          const payload = (await response.json().catch(() => ({}))) as OverviewPayload;
          if (!response.ok || payload.loggedIn === false) {
            throw new Error(payload.message || payload.error || (payload.loggedIn === false ? "برای دیدن فعالیت‌ها وارد حساب شو." : "دریافت فعالیت‌ها انجام نشد."));
          }
          if (!active) return;
          setMetrics({ ...EMPTY_METRICS, ...(payload.metrics ?? {}) });
          setActivity(Array.isArray(payload.activity) ? payload.activity : []);
          setPage(1);
        })
        .catch((cause) => {
          if (!active) return;
          setError(cause instanceof Error ? cause.message : "فعالیت‌ها دریافت نشدند. دوباره تلاش کن.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });

    return () => {
      active = false;
      cancel();
    };
  }, [reloadVersion]);

  const filteredActivity = useMemo(() => {
    const normalizedQuery = normalizeSearch(query);
    return activity.filter((item) => {
      if (filter !== "all" && activityGroup(item.kind) !== filter) return false;
      if (!normalizedQuery) return true;
      return normalizeSearch(`${item.title} ${item.detail}`).includes(normalizedQuery);
    });
  }, [activity, filter, query]);

  const pageCount = Math.max(1, Math.ceil(filteredActivity.length / ACTIVITY_PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageStart = (safePage - 1) * ACTIVITY_PAGE_SIZE;
  const visibleActivity = filteredActivity.slice(pageStart, pageStart + ACTIVITY_PAGE_SIZE);

  const summary = [
    { label: "اتفاق‌های امروز", value: metrics.todayCount, icon: Activity },
    { label: "پرداخت‌های موفق", value: metrics.paymentsCount, icon: CreditCard },
    { label: "گفت‌وگو و پاسخ", value: metrics.discussions + metrics.replies, icon: MessageCircle },
    { label: "اعلان نخوانده", value: metrics.unreadNotifications, icon: Bell },
  ];

  function openActivity(item: ActivityItem) {
    if (item.kind === "payment" && item.orderCode) {
      window.location.assign(`/me?view=payments&payment=${encodeURIComponent(item.orderCode)}`);
      return;
    }
    if (item.href) window.location.assign(item.href);
  }

  return (
    <section className="space-y-5" aria-labelledby="recent-account-activity-title">
      <div className="dashboard-card p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-right">
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
                <Activity className="h-5 w-5" />
              </span>
              <div>
                <h2 id="recent-account-activity-title" className="text-lg font-black text-slate-950">
                  فعالیت اخیر
                </h2>
                <p className="mt-1 text-xs font-bold leading-6 text-slate-500">
                  آخرین پرداخت‌ها، گفت‌وگوها و اعلان‌های مرتبط با حساب تو.
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReloadVersion((value) => value + 1)}
            disabled={loading}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 text-xs font-black text-violet-700 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            تازه‌سازی
          </button>
        </div>
      </div>

      {!error ? <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {summary.map((item) => {
          const Icon = item.icon;
          return (
            <article key={item.label} className="dashboard-card p-4 text-right">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-700">
                <Icon className="h-5 w-5" />
              </span>
              <p className="mt-4 text-2xl font-black text-slate-950">{toFa(item.value)}</p>
              <p className="mt-1 text-xs font-bold text-slate-500">{item.label}</p>
            </article>
          );
        })}
      </div> : null}

      <div className="dashboard-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative block min-w-0 flex-1">
            <span className="sr-only">جست‌وجو در فعالیت‌ها</span>
            <Search className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(1);
              }}
              placeholder="جست‌وجو در فعالیت‌ها..."
              className="h-12 w-full rounded-2xl border border-violet-100 bg-white pr-11 pl-4 text-sm font-bold text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
            />
          </label>

          <div className="flex max-w-full gap-2 overflow-x-auto pb-1" role="tablist" aria-label="فیلتر فعالیت‌ها">
            {FILTERS.map((item) => {
              const Icon = item.icon;
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setFilter(item.id);
                    setPage(1);
                  }}
                  className={cn(
                    "group inline-flex h-11 shrink-0 items-center gap-2 rounded-2xl border px-3.5 text-xs font-black transition duration-200",
                    active
                      ? "border-violet-700 bg-violet-700 text-white shadow-sm"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-7 w-7 shrink-0 place-items-center rounded-xl transition duration-200",
                      active
                        ? "bg-white/15 text-white"
                        : "bg-white text-slate-500 ring-1 ring-slate-200 group-hover:text-violet-700 group-hover:ring-violet-200",
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5" aria-live="polite">
          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="h-24 animate-pulse rounded-3xl bg-slate-100" />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-3xl border border-rose-100 bg-rose-50 p-6 text-center">
              <p className="text-sm font-black text-rose-700">{error}</p>
              <button
                type="button"
                onClick={() => setReloadVersion((value) => value + 1)}
                className="mt-4 inline-flex h-10 items-center gap-2 rounded-2xl bg-white px-4 text-xs font-black text-rose-700"
              >
                <RefreshCw className="h-4 w-4" />
                تلاش دوباره
              </button>
            </div>
          ) : filteredActivity.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50 px-5 py-10 text-center">
              <Inbox className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-3 text-sm font-black text-slate-600">
                {activity.length === 0 ? "هنوز فعالیتی ثبت نشده است." : "فعالیتی مطابق این جست‌وجو پیدا نشد."}
              </p>
              <p className="mt-2 text-xs font-bold text-slate-400">
                {activity.length === 0
                  ? "پرداخت، گفت‌وگو و اعلان‌های بعدی اینجا نمایش داده می‌شوند."
                  : "عبارت جست‌وجو یا فیلتر را تغییر بده."}
              </p>
            </div>
          ) : (
            <>
              <div className="relative isolate space-y-3">
                {visibleActivity.length > 1 ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-10 right-9 top-10 z-0 w-px bg-slate-200 sm:bottom-12 sm:right-11 sm:top-12"
                  />
                ) : null}
                {visibleActivity.map((item, index) => {
                  const visual = activityVisual(item.kind);
                  const Icon = visual.icon;
                  const actionable = Boolean(item.href || (item.kind === "payment" && item.orderCode));
                  return (
                    <article
                      key={`${item.kind}-${item.createdAt}-${pageStart + index}`}
                      className="group relative z-10 flex items-start gap-3 rounded-3xl border border-violet-100 bg-white p-4 text-right shadow-[0_8px_24px_rgba(76,29,149,0.035)] transition duration-200 hover:border-violet-200 hover:bg-violet-50 hover:shadow-[0_14px_34px_rgba(76,29,149,0.08)] sm:p-5"
                    >
                      <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-2xl ring-[5px] ring-white transition duration-200 group-hover:ring-violet-50 sm:h-12 sm:w-12", visual.soft, visual.text)}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-black text-slate-900">{item.title}</h3>
                          <span className={cn("rounded-full px-2.5 py-1 text-[10px] font-black", visual.soft, visual.text)}>
                            {visual.label}
                          </span>
                        </div>
                        {item.detail ? (
                          <p className="mt-2 line-clamp-2 text-xs font-bold leading-6 text-slate-500">{item.detail}</p>
                        ) : null}
                        <p className="mt-2 text-[11px] font-bold text-slate-400">{faDate(item.createdAt)}</p>
                      </div>
                      {actionable ? (
                        <button
                          type="button"
                          onClick={() => openActivity(item)}
                          className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-violet-700 ring-1 ring-violet-100 transition hover:bg-violet-100"
                          aria-label={`مشاهده ${item.title}`}
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                      ) : null}
                    </article>
                  );
                })}
              </div>
              <Paginator
                page={safePage}
                pageCount={pageCount}
                onChange={setPage}
                total={filteredActivity.length}
                perPage={ACTIVITY_PAGE_SIZE}
              />
            </>
          )}
        </div>
      </div>
    </section>
  );
}
